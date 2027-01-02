import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Brain,
  Check,
  Clock,
  Download,
  Eye,
  Flame,
  ListChecks,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { notesApi } from '../api';
import type { NoteFolder, NoteRecord } from '../types';
import { parseInlineMarkdown, serializeQcmBlock } from '../utils/markdownEngine';
import { computeConcoursDiscordanceScore } from '../utils/medicalSuiteEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import {
  autoExtractFlashcardsFromCourse,
  buildFlashcardQuizOptions,
  exportFlashcardsToAnkiTsv,
  extractFlashcards,
  parseAnkiTsvCsvToMarkdown,
  scheduleFlashcardReview,
  type AutoExtractedFlashcard,
  type FlashcardItem,
  type FlashcardProgress,
} from '../utils/wikiFeatures';
import { InlineMathSpan } from './MathMermaidRenderer';

const SM2_STORAGE_KEY = 'notebook_notes_flashcards_sm2_v1';
const STATS_STORAGE_KEY = 'notebook_flashcards_stats_v1';
const HEATMAP_STORAGE_KEY = 'notebook_flashcards_heatmap_v1';
const OUTCOMES_STORAGE_KEY = 'notebook_flashcards_outcomes_v1';

interface CardOutcomeEntry {
  attempts: number;
  correctCount: number;
  lapses: number;
  lastQuality: number;
  isWeak: boolean;
}

function loadHeatmapMap(): Record<string, { reviewed: number; correct: number }> {
  try {
    const raw = localStorage.getItem(HEATMAP_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, { reviewed: number; correct: number }>) : {};
  } catch {
    return {};
  }
}

function loadOutcomesMap(): Record<string, CardOutcomeEntry> {
  try {
    const raw = localStorage.getItem(OUTCOMES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CardOutcomeEntry>) : {};
  } catch {
    return {};
  }
}

interface FlashcardStats {
  streakDays: number;
  lastDate: string;
  reviewedToday: number;
  correctToday: number;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayIsoDate(): string {
  return new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
}

function loadProgressMap(): Record<string, FlashcardProgress> {
  try {
    const raw = localStorage.getItem(SM2_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, FlashcardProgress>) : {};
  } catch {
    return {};
  }
}

function loadStats(): FlashcardStats {
  const today = todayIsoDate();
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return { streakDays: 0, lastDate: '', reviewedToday: 0, correctToday: 0 };
    const parsed = JSON.parse(raw) as FlashcardStats;
    if (parsed.lastDate === today) return parsed;
    const stillStreak = parsed.lastDate === yesterdayIsoDate();
    return {
      streakDays: stillStreak ? parsed.streakDays : 0,
      lastDate: today,
      reviewedToday: 0,
      correctToday: 0,
    };
  } catch {
    return { streakDays: 0, lastDate: today, reviewedToday: 0, correctToday: 0 };
  }
}

function formatTimerSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

interface ExamAttempt {
  card: FlashcardItem;
  userAnswer: string;
  correct: boolean;
  points?: number;
  discordances?: number;
}

interface NoteFlashcardsModalProps {
  notes: NoteRecord[];
  folders?: NoteFolder[];
  activeNoteId: string | null;
  attachmentUrls?: Record<string, string>;
  theme: NotesThemePreset;
  onInsertSampleCard: (md: string) => void;
  onClose: () => void;
}

export const NoteFlashcardsModal: React.FC<NoteFlashcardsModalProps> = ({
  notes,
  folders = [],
  activeNoteId,
  attachmentUrls,
  theme,
  onInsertSampleCard,
  onClose,
}) => {
  const [studyMode, setStudyMode] = useState<'sm2' | 'quiz' | 'exam' | 'create' | 'stats'>('sm2');
  const [scope, setScope] = useState<'active' | 'all'>(activeNoteId ? 'active' : 'all');
  const [dueOnly, setDueOnly] = useState(false);
  const [weakOnly, setWeakOnly] = useState(false);
  const [progressMap, setProgressMap] = useState<Record<string, FlashcardProgress>>(() => loadProgressMap());
  const [stats, setStats] = useState<FlashcardStats>(() => loadStats());
  const [heatmapMap, setHeatmapMap] = useState<Record<string, { reviewed: number; correct: number }>>(() =>
    loadHeatmapMap(),
  );
  const [outcomesMap, setOutcomesMap] = useState<Record<string, CardOutcomeEntry>>(() => loadOutcomesMap());
  const [cardIdx, setCardIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  // Quiz & Cloze interactive states
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [selectedMultiChoices, setSelectedMultiChoices] = useState<string[]>([]);
  const [clozeInput, setClozeInput] = useState('');
  const [quizFeedback, setQuizFeedback] = useState<{ correct: boolean; expected: string } | null>(null);

  // Custom QCM / Flashcard / Cloze Creator states
  const [createKind, setCreateKind] = useState<'qcm' | 'qa' | 'cloze'>('qcm');
  const [draftQcmQuestion, setDraftQcmQuestion] = useState('');
  const [draftQcmOptions, setDraftQcmOptions] = useState<Array<{ text: string; isCorrect: boolean }>>([
    { text: '', isCorrect: true },
    { text: '', isCorrect: false },
    { text: '', isCorrect: false },
    { text: '', isCorrect: false },
  ]);
  const [draftQcmExplanation, setDraftQcmExplanation] = useState('');
  const [draftQaQuestion, setDraftQaQuestion] = useState('');
  const [draftQaAnswer, setDraftQaAnswer] = useState('');
  const [draftClozeBefore, setDraftClozeBefore] = useState('');
  const [draftClozeMissing, setDraftClozeMissing] = useState('');
  const [draftClozeAfter, setDraftClozeAfter] = useState('');
  const [autoExtractList, setAutoExtractList] = useState<AutoExtractedFlashcard[] | null>(null);
  const [autoSelectedIdx, setAutoSelectedIdx] = useState<Record<number, boolean>>({});

  // Exam timer & Multi-dossier Épreuve Blanche states
  const [examMinutes, setExamMinutes] = useState<number>(20);
  const [examRunning, setExamRunning] = useState(false);
  const [examFinished, setExamFinished] = useState(false);
  const [examRemainingSec, setExamRemainingSec] = useState(1200);
  const [examAttempts, setExamAttempts] = useState<ExamAttempt[]>([]);
  const [examFolderIds, setExamFolderIds] = useState<string[]>([]);
  const [examDpQcmOnly, setExamDpQcmOnly] = useState<boolean>(false);

  // Hands-free SM-2 Audio mode states
  const [audioLoopActive, setAudioLoopActive] = useState(false);
  const [audioPauseSec, setAudioPauseSec] = useState<number>(4);
  const [audioPhaseLabel, setAudioPhaseLabel] = useState<string>('');
  const audioTimerRef = useRef<number | null>(null);

  const [importNotice, setImportNotice] = useState<string | null>(null);
  const ankiInputRef = useRef<HTMLInputElement | null>(null);
  const [occSrcCache, setOccSrcCache] = useState<Record<string, string>>(() => ({
    ...(attachmentUrls ?? {}),
  }));

  const availableExamFolders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notes) {
      if (n.is_trashed || n.is_locked) continue;
      const fid = n.folder_id || '__root__';
      counts.set(fid, (counts.get(fid) || 0) + 1);
    }
    const items: Array<{ id: string; name: string; count: number }> = [];
    counts.forEach((count, fid) => {
      if (fid === '__root__') {
        items.push({ id: '__root__', name: 'Notes racine', count });
      } else {
        const f = folders.find((fl) => fl.id === fid);
        items.push({ id: fid, name: f?.name || fid, count });
      }
    });
    return items.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [notes, folders]);

  const effectiveScopeNotes = useMemo(() => {
    if (studyMode === 'exam' && examFolderIds.length > 0) {
      const sel = new Set(examFolderIds);
      return notes.filter((n) => sel.has(n.folder_id || '__root__'));
    }
    return notes;
  }, [studyMode, examFolderIds, notes]);

  const allScopeCards = useMemo(() => {
    const useActive = studyMode === 'exam' && examFolderIds.length > 0 ? null : scope === 'active' ? activeNoteId : null;
    let extracted = extractFlashcards(effectiveScopeNotes, useActive);
    if (studyMode === 'exam' && examDpQcmOnly) {
      extracted = extracted.filter((c) => c.kind === 'qcm');
    }
    return extracted;
  }, [effectiveScopeNotes, scope, activeNoteId, studyMode, examFolderIds, examDpQcmOnly]);

  const weakCount = useMemo(
    () => allScopeCards.filter((c) => Boolean(outcomesMap[c.id]?.isWeak)).length,
    [allScopeCards, outcomesMap],
  );

  const cards = useMemo(() => {
    let list = allScopeCards;
    if (weakOnly) {
      list = list.filter((c) => Boolean(outcomesMap[c.id]?.isWeak));
    }
    if (!dueOnly || studyMode !== 'sm2') return list;
    const now = Date.now();
    return list.filter((c) => (progressMap[c.id]?.dueAt ?? 0) <= now);
  }, [allScopeCards, weakOnly, dueOnly, studyMode, progressMap, outcomesMap]);

  const current = cards[Math.min(cardIdx, Math.max(0, cards.length - 1))] ?? null;

  const stopHandsFreeAudio = () => {
    if (audioTimerRef.current !== null) {
      window.clearTimeout(audioTimerRef.current);
      audioTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setAudioPhaseLabel('');
  };

  useEffect(() => {
    if (!audioLoopActive || studyMode !== 'sm2' || !current) {
      stopHandsFreeAudio();
      return;
    }
    let cancelled = false;
    const cleanSpeech = (txt: string) =>
      txt.replace(/\$\$?([^$]+)\$\$?/g, '$1').replace(/[*_`#>]/g, ' ').replace(/\s+/g, ' ').trim();
    const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

    const speakUtterance = (text: string, onDone: () => void) => {
      if (cancelled) return;
      if (!synth) {
        audioTimerRef.current = window.setTimeout(onDone, 1800);
        return;
      }
      try {
        synth.cancel();
        const u = new SpeechSynthesisUtterance(cleanSpeech(text));
        u.lang = 'fr-FR';
        u.rate = 1.02;
        u.onend = () => {
          if (!cancelled) onDone();
        };
        u.onerror = () => {
          if (!cancelled) onDone();
        };
        synth.speak(u);
      } catch {
        audioTimerRef.current = window.setTimeout(onDone, 1800);
      }
    };

    setRevealed(false);
    setAudioPhaseLabel('Lecture question…');
    speakUtterance(current.question, () => {
      if (cancelled) return;
      setAudioPhaseLabel(`Réflexion (${audioPauseSec}s)…`);
      audioTimerRef.current = window.setTimeout(() => {
        if (cancelled) return;
        setRevealed(true);
        setAudioPhaseLabel('Lecture réponse…');
        speakUtterance(current.answer, () => {
          if (cancelled) return;
          setAudioPhaseLabel('Carte suivante…');
          audioTimerRef.current = window.setTimeout(() => {
            if (cancelled) return;
            setRevealed(false);
            setCardIdx((i) => (cards.length > 0 ? (i + 1) % cards.length : 0));
          }, 1400);
        });
      }, Math.max(1, audioPauseSec) * 1000);
    });

    return () => {
      cancelled = true;
      stopHandsFreeAudio();
    };
  }, [audioLoopActive, studyMode, current?.id, audioPauseSec, cards.length]);

  useEffect(() => {
    const raw = current?.occlusion?.imageSrc;
    if (!raw || !raw.startsWith('attachment:')) return;
    const attId = raw.slice('attachment:'.length).trim();
    if (!attId || occSrcCache[attId]) return;
    notesApi
      .readAttachmentDataUrl(current.noteId, attId)
      .then((url) => {
        if (url) setOccSrcCache((prev) => ({ ...prev, [attId]: url }));
      })
      .catch(() => {});
  }, [current, occSrcCache]);

  const resolveOcclusionSrc = (src: string): string => {
    if (!src.startsWith('attachment:')) return src;
    const attId = src.slice('attachment:'.length).trim();
    return occSrcCache[attId] ?? attachmentUrls?.[attId] ?? '';
  };

  const renderOcclusionStage = (card: FlashcardItem, isRevealed: boolean) => {
    const occ = card.occlusion;
    if (!occ) return null;
    const imgSrc = resolveOcclusionSrc(occ.imageSrc);
    if (!imgSrc) {
      return (
        <div
          className="h-32 w-full rounded-xl border flex items-center justify-center text-[11px]"
          style={{ borderColor: theme.border, background: theme.cardBg, color: theme.muted }}
        >
          Chargement du schéma anatomique…
        </div>
      );
    }
    return (
      <div
        className="relative inline-block max-w-full rounded-xl overflow-hidden border mx-auto"
        style={{ borderColor: theme.border, background: '#0b0f17' }}
      >
        <img src={imgSrc} alt={occ.title} className="max-h-56 w-auto block pointer-events-none" />
        {occ.boxes.map((b, bi) => {
          const targetBox = occ.boxes.find((bx) => bx.id === occ.targetBoxId);
          const targetGroup = targetBox?.group?.trim();
          const isTarget =
            b.id === occ.targetBoxId || (Boolean(targetGroup) && b.group?.trim() === targetGroup);
          if (!isTarget && occ.mode === 'hide_one') return null;
          const bg = isTarget
            ? isRevealed
              ? 'rgba(16,185,129,0.16)'
              : '#f59e0b'
            : theme.accent;
          return (
            <div
              key={b.id}
              className="absolute flex items-center justify-center rounded"
              style={{
                left: `${b.xPct}%`,
                top: `${b.yPct}%`,
                width: `${b.wPct}%`,
                height: `${b.hPct}%`,
                background: bg,
                border: isTarget
                  ? isRevealed
                    ? '2px dashed #10b981'
                    : '2px solid #ffffff'
                  : '1px solid rgba(255,255,255,0.65)',
              }}
            >
              <span
                className="px-1 rounded text-[10px] font-mono font-bold text-white"
                style={{ background: isTarget && isRevealed ? '#10b981' : 'rgba(0,0,0,0.6)' }}
              >
                {isTarget ? (isRevealed ? `#${bi + 1}` : '?') : `#${bi + 1}`}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  const qcmChoices = useMemo(() => {
    if (!current) return [];
    return buildFlashcardQuizOptions(current, allScopeCards, 4);
  }, [current, allScopeCards]);

  useEffect(() => {
    if (!examRunning || examFinished) return;
    const timer = window.setInterval(() => {
      setExamRemainingSec((prev) => {
        if (prev <= 1) {
          setExamRunning(false);
          setExamFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [examRunning, examFinished]);

  const recordStatOutcome = (isCorrect: boolean, cardId?: string, quality?: number) => {
    const today = todayIsoDate();
    setStats((prev) => {
      const sameDay = prev.lastDate === today;
      const hadYesterday = prev.lastDate === yesterdayIsoDate();
      const nextStreak =
        prev.streakDays === 0 ? 1 : sameDay ? prev.streakDays : hadYesterday ? prev.streakDays + 1 : 1;
      const next: FlashcardStats = {
        streakDays: nextStreak,
        lastDate: today,
        reviewedToday: (sameDay ? prev.reviewedToday : 0) + 1,
        correctToday: (sameDay ? prev.correctToday : 0) + (isCorrect ? 1 : 0),
      };
      try {
        localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setHeatmapMap((prev) => {
      const curDay = prev[today] ?? { reviewed: 0, correct: 0 };
      const next = {
        ...prev,
        [today]: { reviewed: curDay.reviewed + 1, correct: curDay.correct + (isCorrect ? 1 : 0) },
      };
      try {
        localStorage.setItem(HEATMAP_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (cardId) {
      setOutcomesMap((prev) => {
        const cur = prev[cardId] ?? { attempts: 0, correctCount: 0, lapses: 0, lastQuality: 2, isWeak: false };
        const qVal = typeof quality === 'number' ? quality : isCorrect ? 2 : 0;
        const nextLapses = qVal <= 1 ? cur.lapses + 1 : cur.lapses;
        const nextWeak =
          qVal <= 1 ||
          (cur.attempts + 1 >= 2 && (cur.correctCount + (isCorrect ? 1 : 0)) / (cur.attempts + 1) < 0.65);
        const next: Record<string, CardOutcomeEntry> = {
          ...prev,
          [cardId]: {
            attempts: cur.attempts + 1,
            correctCount: cur.correctCount + (isCorrect ? 1 : 0),
            lapses: nextLapses,
            lastQuality: qVal,
            isWeak: nextWeak,
          },
        };
        try {
          localStorage.setItem(OUTCOMES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  };

  const resetQuestionUi = () => {
    setRevealed(false);
    setSelectedChoice(null);
    setSelectedMultiChoices([]);
    setClozeInput('');
    setQuizFeedback(null);
  };

  const gradeCard = (quality: 0 | 1 | 2 | 3) => {
    if (!current) return;
    const nextEntry = scheduleFlashcardReview(progressMap[current.id], quality);
    const nextMap = { ...progressMap, [current.id]: nextEntry };
    setProgressMap(nextMap);
    try {
      localStorage.setItem(SM2_STORAGE_KEY, JSON.stringify(nextMap));
    } catch {
      // ignore
    }
    recordStatOutcome(quality >= 2, current.id, quality);
    resetQuestionUi();
    setCardIdx((i) => (cards.length > 0 ? (i + 1) % cards.length : 0));
  };

  const submitAnswer = (userAnswer: string) => {
    if (!current || quizFeedback) return;
    const expected = current.answer.trim();
    const isCorrect =
      current.correctChoices && current.correctChoices.length > 0
        ? current.correctChoices.some((c) => c.trim().toLowerCase() === userAnswer.trim().toLowerCase())
        : userAnswer.trim().toLowerCase() === expected.toLowerCase();
    let points = isCorrect ? 1 : 0;
    let discordances = isCorrect ? 0 : 1;
    if (current.kind === 'qcm' && current.choices && current.choices.length >= 2 && current.correctChoices) {
      const pickedIdx = current.choices.findIndex((c) => c.trim().toLowerCase() === userAnswer.trim().toLowerCase());
      const correctIndices = current.choices
        .map((c, ci) => (current.correctChoices?.some((cc) => cc.trim().toLowerCase() === c.trim().toLowerCase()) ? ci : -1))
        .filter((ci) => ci >= 0);
      const disc = computeConcoursDiscordanceScore(pickedIdx >= 0 ? [pickedIdx] : [], correctIndices, current.choices.length);
      points = disc.points;
      discordances = disc.discordances;
    }
    setSelectedChoice(userAnswer);
    setQuizFeedback({ correct: isCorrect, expected });
    recordStatOutcome(isCorrect, current.id, isCorrect ? 2 : 0);

    if (studyMode === 'exam') {
      setExamAttempts((prev) => [...prev, { card: current, userAnswer, correct: isCorrect, points, discordances }]);
    }
  };

  const submitMultiQcmAnswer = () => {
    if (!current || quizFeedback || !current.correctChoices) return;
    const expectedSet = new Set(current.correctChoices.map((c) => c.trim().toLowerCase()));
    const pickedSet = new Set(selectedMultiChoices.map((c) => c.trim().toLowerCase()));
    const isCorrect =
      expectedSet.size === pickedSet.size &&
      Array.from(expectedSet).every((c) => pickedSet.has(c));
    let points = isCorrect ? 1 : 0;
    let discordances = isCorrect ? 0 : 1;
    if (current.choices && current.choices.length >= 2) {
      const pickedIndices = current.choices
        .map((c, ci) => (pickedSet.has(c.trim().toLowerCase()) ? ci : -1))
        .filter((ci) => ci >= 0);
      const correctIndices = current.choices
        .map((c, ci) => (expectedSet.has(c.trim().toLowerCase()) ? ci : -1))
        .filter((ci) => ci >= 0);
      const disc = computeConcoursDiscordanceScore(pickedIndices, correctIndices, current.choices.length);
      points = disc.points;
      discordances = disc.discordances;
    }
    const userSummary = selectedMultiChoices.join(' ; ');
    const expected = current.correctChoices.join(' ; ');
    setQuizFeedback({ correct: isCorrect, expected });
    recordStatOutcome(isCorrect, current.id, isCorrect ? 2 : points >= 0.5 ? 1 : 0);

    if (studyMode === 'exam') {
      setExamAttempts((prev) => [...prev, { card: current, userAnswer: userSummary, correct: isCorrect, points, discordances }]);
    }
  };

  const buildCreatedMarkdown = (): string | null => {
    if (createKind === 'qcm') {
      const validOpts = draftQcmOptions.filter((o) => o.text.trim().length > 0);
      if (!draftQcmQuestion.trim() || validOpts.length < 2) return null;
      const ensuredOpts = validOpts.some((o) => o.isCorrect)
        ? validOpts
        : validOpts.map((o, idx) => (idx === 0 ? { ...o, isCorrect: true } : o));
      return serializeQcmBlock([
        {
          question: draftQcmQuestion.trim(),
          options: ensuredOpts,
          multiple: ensuredOpts.filter((o) => o.isCorrect).length > 1,
          explanation: draftQcmExplanation.trim() || undefined,
        },
      ]);
    }
    if (createKind === 'qa') {
      if (!draftQaQuestion.trim() || !draftQaAnswer.trim()) return null;
      return `${draftQaQuestion.trim()} :: ${draftQaAnswer.trim()}`;
    }
    if (!draftClozeMissing.trim()) return null;
    const sentence = [draftClozeBefore.trim(), `{{${draftClozeMissing.trim()}}}`, draftClozeAfter.trim()]
      .filter(Boolean)
      .join(' ');
    return sentence;
  };

  const handleInsertCreated = (closeAfter: boolean) => {
    const md = buildCreatedMarkdown();
    if (!md) return;
    onInsertSampleCard(md);
    if (createKind === 'qcm') {
      setDraftQcmQuestion('');
      setDraftQcmOptions([
        { text: '', isCorrect: true },
        { text: '', isCorrect: false },
        { text: '', isCorrect: false },
        { text: '', isCorrect: false },
      ]);
      setDraftQcmExplanation('');
    } else if (createKind === 'qa') {
      setDraftQaQuestion('');
      setDraftQaAnswer('');
    } else {
      setDraftClozeBefore('');
      setDraftClozeMissing('');
      setDraftClozeAfter('');
    }
    setImportNotice(
      createKind === 'qcm'
        ? 'QCM interactif inséré dans la note active ✓'
        : createKind === 'qa'
          ? 'Flashcard insérée dans la note active ✓'
          : 'Texte à trous inséré dans la note active ✓',
    );
    if (closeAfter) {
      onClose();
    }
  };

  const goNextQuizOrExam = () => {
    resetQuestionUi();
    if (studyMode === 'exam') {
      if (cardIdx + 1 >= cards.length) {
        setExamRunning(false);
        setExamFinished(true);
      } else {
        setCardIdx((i) => i + 1);
      }
    } else {
      setCardIdx((i) => (cards.length > 0 ? (i + 1) % cards.length : 0));
    }
  };

  const startExam = () => {
    setExamAttempts([]);
    setCardIdx(0);
    resetQuestionUi();
    setExamRemainingSec(Math.max(1, examMinutes) * 60);
    setExamFinished(false);
    setExamRunning(true);
  };

  const activeNoteObj = useMemo(
    () => (activeNoteId ? notes.find((n) => n.id === activeNoteId) ?? null : null),
    [notes, activeNoteId],
  );

  const handleOpenAutoExtract = () => {
    if (!activeNoteObj) {
      setImportNotice('Ouvrez une note de cours pour extraire automatiquement des cartes.');
      return;
    }
    const candidates = autoExtractFlashcardsFromCourse(activeNoteObj.content);
    setAutoExtractList(candidates);
    const sel: Record<number, boolean> = {};
    candidates.forEach((_, idx) => {
      sel[idx] = true;
    });
    setAutoSelectedIdx(sel);
    setStudyMode('create');
  };

  const handleInsertAutoExtracted = () => {
    if (!autoExtractList) return;
    const picked = autoExtractList.filter((_, idx) => Boolean(autoSelectedIdx[idx]));
    if (picked.length === 0) return;
    const md = picked.map((c) => c.markdown).join('\n');
    onInsertSampleCard(`\n${md}\n`);
    setImportNotice(`${picked.length} carte(s) générée(s) automatiquement et ajoutée(s) à la note ✓`);
    setAutoExtractList(null);
  };

  const handleExportAnki = () => {
    if (allScopeCards.length === 0) return;
    const tsv = exportFlashcardsToAnkiTsv(allScopeCards);
    const blob = new Blob([tsv], { type: 'text/tab-separated-values;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `notebook-anki-${todayIsoDate()}.tsv`;
    a.click();
    URL.revokeObjectURL(url);
    setImportNotice(`${allScopeCards.length} carte(s) exportée(s) au format TSV ✓`);
  };

  const handleImportAnkiFile = async (file: File) => {
    try {
      const txt = await file.text();
      const parsed = parseAnkiTsvCsvToMarkdown(txt);
      if (parsed.length === 0) {
        setImportNotice('Aucune paire Question / Réponse détectée dans ce fichier.');
        return;
      }
      const md = parsed.map((c) => `${c.question} :: ${c.answer}`).join('\n');
      onInsertSampleCard(`\n## Cartes importées (${file.name})\n${md}\n`);
      setImportNotice(`${parsed.length} carte(s) importée(s) dans la note active ✓`);
    } catch (e) {
      setImportNotice(String(e));
    }
  };

  const renderRichText = (text: string) =>
    parseInlineMarkdown(text).map((seg, i) => {
      if (seg.kind === 'math') return <InlineMathSpan key={i} tex={seg.tex} theme={theme} />;
      if (seg.kind === 'code') return <code key={i} className="px-1 rounded font-mono" style={{ background: theme.appBg }}>{seg.text}</code>;
      if (seg.kind === 'text') return <React.Fragment key={i}>{seg.text}</React.Fragment>;
      if ('children' in seg) return <span key={i}>{seg.children.map((c) => ('text' in c ? c.text : '')).join('')}</span>;
      return null;
    });

  const accuracyPct = stats.reviewedToday > 0 ? Math.round((stats.correctToday / stats.reviewedToday) * 100) : 100;
  const examScoreCount = examAttempts.filter((a) => a.correct).length;
  const examTotalPoints = Number(
    examAttempts.reduce((sum, a) => sum + (a.points ?? (a.correct ? 1 : 0)), 0).toFixed(2),
  );
  const examScoreOutOf20 =
    examAttempts.length > 0 ? Math.round((examTotalPoints / examAttempts.length) * 200) / 10 : 0;

  const examTagBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; pts: number }>();
    for (const att of examAttempts) {
      const n = notes.find((x) => x.id === att.card.noteId);
      const disc = n?.tags && n.tags.length > 0 ? `#${n.tags[0]}` : att.card.noteTitle;
      const cur = map.get(disc) ?? { total: 0, pts: 0 };
      cur.total += 1;
      cur.pts += att.points ?? (att.correct ? 1 : 0);
      map.set(disc, cur);
    }
    return Array.from(map.entries()).map(([discipline, v]) => ({
      discipline,
      total: v.total,
      pts: Math.round(v.pts * 100) / 100,
      pct: Math.round((v.pts / Math.max(1, v.total)) * 100),
      outOf20: Math.round((v.pts / Math.max(1, v.total)) * 200) / 10,
    }));
  }, [examAttempts, notes]);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        className="w-full max-w-3xl max-h-[90vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 shrink-0" style={{ borderColor: theme.border, background: theme.sidebarBg }}>
          <div className="flex flex-wrap items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <Brain className="w-4 h-4" style={{ color: theme.accent }} />
            <span>Flashcards &amp; Examens ({cards.length})</span>
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
              style={{ background: 'rgba(245,158,11,0.16)', color: '#f59e0b' }}
              title="Série quotidienne et réussite du jour"
            >
              <Flame className="w-3 h-3" /> {stats.streakDays}j · {stats.reviewedToday} rép. ({accuracyPct}%)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeNoteId && (
              <button
                type="button"
                onClick={handleOpenAutoExtract}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-90"
                style={{ borderColor: theme.accent, background: theme.accentSoft, color: theme.accent }}
                title="Repérer automatiquement définitions, propriétés et formules du cours actif"
              >
                <Sparkles className="w-3 h-3" /> Générer depuis cette note
              </button>
            )}
            {activeNoteId && (
              <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: theme.border, background: theme.appBg }}>
                <button
                  type="button"
                  onClick={() => { setScope('active'); setCardIdx(0); resetQuestionUi(); }}
                  className="px-2 py-0.5 rounded font-semibold cursor-pointer"
                  style={{ background: scope === 'active' ? theme.accent : 'transparent', color: scope === 'active' ? '#fff' : theme.muted }}
                >
                  Note active
                </button>
                <button
                  type="button"
                  onClick={() => { setScope('all'); setCardIdx(0); resetQuestionUi(); }}
                  className="px-2 py-0.5 rounded font-semibold cursor-pointer"
                  style={{ background: scope === 'all' ? theme.accent : 'transparent', color: scope === 'all' ? '#fff' : theme.muted }}
                >
                  Tout le Wiki
                </button>
              </div>
            )}

            <input
              ref={ankiInputRef}
              type="file"
              accept=".csv,.tsv,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportAnkiFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => ankiInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border }}
              title="Importer un paquet de flashcards (.csv / .tsv)"
            >
              <Upload className="w-3 h-3" /> Import CSV/TSV
            </button>
            <button
              type="button"
              disabled={allScopeCards.length === 0}
              onClick={handleExportAnki}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] disabled:opacity-40 cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border }}
              title="Exporter les flashcards (.tsv)"
            >
              <Download className="w-3 h-3" /> Export TSV
            </button>

            <button type="button" onClick={onClose} className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Bar */}
        <div className="px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 shrink-0" style={{ borderColor: theme.border, background: theme.appBg }}>
          <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: theme.border, background: theme.cardBg }}>
            <button
              type="button"
              onClick={() => { setStudyMode('sm2'); setExamRunning(false); setExamFinished(false); resetQuestionUi(); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold cursor-pointer"
              style={{ background: studyMode === 'sm2' ? theme.accent : 'transparent', color: studyMode === 'sm2' ? '#fff' : theme.muted }}
            >
              <Brain className="w-3 h-3" /> Révision SM-2
            </button>
            <button
              type="button"
              onClick={() => { setStudyMode('quiz'); setExamRunning(false); setExamFinished(false); setCardIdx(0); resetQuestionUi(); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold cursor-pointer"
              style={{ background: studyMode === 'quiz' ? theme.accent : 'transparent', color: studyMode === 'quiz' ? '#fff' : theme.muted }}
            >
              <ListChecks className="w-3 h-3" /> Quiz QCM &amp; Trous
            </button>
            <button
              type="button"
              onClick={() => { setStudyMode('exam'); setExamFinished(false); setExamRunning(false); setCardIdx(0); resetQuestionUi(); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold cursor-pointer"
              style={{ background: studyMode === 'exam' ? theme.accent : 'transparent', color: studyMode === 'exam' ? '#fff' : theme.muted }}
            >
              <Clock className="w-3 h-3" /> Examen Chrono
            </button>
            <button
              type="button"
              onClick={() => { setStudyMode('create'); setExamRunning(false); setExamFinished(false); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold cursor-pointer"
              style={{ background: studyMode === 'create' ? theme.accent : 'transparent', color: studyMode === 'create' ? '#fff' : theme.muted }}
            >
              <Plus className="w-3 h-3" /> Créer QCM / Carte
            </button>
            <button
              type="button"
              onClick={() => { setStudyMode('stats'); setExamRunning(false); setExamFinished(false); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold cursor-pointer"
              style={{ background: studyMode === 'stats' ? theme.accent : 'transparent', color: studyMode === 'stats' ? '#fff' : theme.muted }}
            >
              <BarChart3 className="w-3 h-3" /> Tableau de bord
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {studyMode !== 'create' && studyMode !== 'stats' && (
              <button
                type="button"
                data-weak-cards-btn="1"
                onClick={() => { setWeakOnly((w) => !w); setCardIdx(0); resetQuestionUi(); }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold cursor-pointer"
                style={{
                  borderColor: weakOnly ? '#ef4444' : theme.border,
                  background: weakOnly ? 'rgba(239,68,68,0.16)' : theme.cardBg,
                  color: weakOnly ? '#ef4444' : theme.muted,
                }}
                title="Réviser uniquement les cartes/QCM ratés ou jugés difficiles"
              >
                <Target className="w-3 h-3" /> Points faibles ({weakCount})
              </button>
            )}
            {studyMode === 'sm2' && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px]">
                  <input type="checkbox" checked={dueOnly} onChange={(e) => { setDueOnly(e.target.checked); setCardIdx(0); }} />
                  <span>Uniquement à réviser</span>
                </label>
                <button
                  type="button"
                  onClick={() => setAudioLoopActive((a) => !a)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold cursor-pointer"
                  style={{
                    borderColor: audioLoopActive ? '#10b981' : theme.border,
                    background: audioLoopActive ? 'rgba(16,185,129,0.16)' : theme.cardBg,
                    color: audioLoopActive ? '#10b981' : theme.muted,
                  }}
                  title="Révision Audio mains-libres (lit question → pause → réponse)"
                >
                  {audioLoopActive ? <Volume2 className="w-3 h-3 animate-pulse" /> : <VolumeX className="w-3 h-3" />}
                  {audioLoopActive ? audioPhaseLabel || 'Audio actif' : 'Audio mains-libres'}
                </button>
                <select
                  value={audioPauseSec}
                  onChange={(e) => setAudioPauseSec(Number(e.target.value))}
                  className="px-1.5 py-0.5 rounded border text-[10.5px] bg-transparent outline-none"
                  style={{ borderColor: theme.border, color: theme.muted }}
                  title="Pause entre question et réponse"
                >
                  {[2, 3, 4, 5, 8].map((s) => (
                    <option key={s} value={s}>Pause {s}s</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {studyMode === 'exam' && (
            <div className="flex items-center gap-2 text-[11px]">
              <select
                value={examMinutes}
                disabled={examRunning}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  setExamMinutes(m);
                  setExamRemainingSec(m * 60);
                }}
                className="px-2 py-1 rounded border bg-transparent outline-none"
                style={{ borderColor: theme.border }}
              >
                <option value={2}>2 min</option>
                <option value={5}>5 min</option>
                <option value={10}>10 min</option>
                <option value={20}>20 min</option>
              </select>
              <span
                className="px-2 py-1 rounded border font-mono font-bold"
                style={{
                  borderColor: examRemainingSec < 30 && examRunning ? '#ef4444' : theme.border,
                  color: examRemainingSec < 30 && examRunning ? '#ef4444' : theme.heading,
                }}
              >
                ⏱ {formatTimerSec(examRemainingSec)}
              </span>
              {!examRunning && (
                <button
                  type="button"
                  disabled={cards.length === 0}
                  onClick={startExam}
                  className="px-3 py-1 rounded-lg text-white font-semibold cursor-pointer disabled:opacity-40"
                  style={{ background: theme.accent }}
                >
                  {examFinished ? 'Recommencer' : 'Démarrer l\'examen'}
                </button>
              )}
            </div>
          )}
        </div>

        {importNotice && (
          <div className="px-4 py-1.5 border-b text-[11px] flex items-center justify-between" style={{ borderColor: theme.border, background: theme.accentSoft, color: theme.accent }}>
            <span>{importNotice}</span>
            <button type="button" onClick={() => setImportNotice(null)} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
          {autoExtractList !== null ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>
                    Extraction automatique depuis « {activeNoteObj?.title || 'Note active'} »
                  </div>
                  <div className="text-[11px]" style={{ color: theme.muted }}>
                    Définitions, propriétés, formules encadrées (`$$...$$`) et mots-clés détectés dans votre cours.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAutoExtractList(null)}
                  className="px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer"
                  style={{ borderColor: theme.border, color: theme.muted }}
                >
                  Fermer l&apos;extraction
                </button>
              </div>
              {autoExtractList.length === 0 ? (
                <div className="p-4 rounded-xl border text-center" style={{ background: theme.appBg, borderColor: theme.border, color: theme.muted }}>
                  Aucune nouvelle définition, propriété ou formule détectée (ou elles sont déjà présentes sous forme de cartes).
                </div>
              ) : (
                <>
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {autoExtractList.map((cand, cIdx) => {
                      const checked = Boolean(autoSelectedIdx[cIdx]);
                      return (
                        <label
                          key={cIdx}
                          className="flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer"
                          style={{
                            background: checked ? theme.accentSoft : theme.appBg,
                            borderColor: checked ? theme.accent : theme.border,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => setAutoSelectedIdx((prev) => ({ ...prev, [cIdx]: !checked }))}
                            className="mt-1 shrink-0"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase"
                                style={{ background: theme.cardBg, color: theme.accent }}
                              >
                                {cand.kind === 'cloze' ? 'Texte à trous' : 'Flashcard'}
                              </span>
                              <span className="font-semibold truncate" style={{ color: theme.heading }}>
                                {renderRichText(cand.previewQ)}
                              </span>
                            </div>
                            <div className="text-[11px]" style={{ color: theme.muted }}>
                              Réponse : <strong style={{ color: theme.heading }}>{renderRichText(cand.previewA)}</strong>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={autoExtractList.every((_, idx) => !autoSelectedIdx[idx])}
                      onClick={handleInsertAutoExtracted}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white font-semibold cursor-pointer disabled:opacity-40"
                      style={{ background: theme.accent }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Insérer {autoExtractList.filter((_, idx) => autoSelectedIdx[idx]).length} carte(s) dans la note
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : studyMode === 'stats' ? (
            <div className="space-y-4">
              {/* 84-day Heatmap */}
              <div className="p-4 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                <div className="flex items-center justify-between">
                  <div className="font-bold text-xs" style={{ color: theme.heading }}>
                    Heatmap d&apos;assiduité (84 derniers jours)
                  </div>
                  <div className="text-[11px]" style={{ color: theme.muted }}>
                    Série : <strong>{stats.streakDays} jour(s)</strong> · Aujourd&apos;hui : <strong>{stats.reviewedToday}</strong>
                  </div>
                </div>
                <div className="grid grid-cols-12 gap-1.5">
                  {Array.from({ length: 84 }, (_, idx) => {
                    const dayStr = new Date(Date.now() - (83 - idx) * 86_400_000).toISOString().slice(0, 10);
                    const rec = heatmapMap[dayStr];
                    const n = rec?.reviewed ?? 0;
                    const opacity = n === 0 ? 0.12 : n < 5 ? 0.35 : n < 15 ? 0.65 : 1;
                    return (
                      <div
                        key={dayStr}
                        title={`${dayStr} : ${n} carte(s) révisée(s)`}
                        className="h-3.5 rounded-sm"
                        style={{
                          background: n === 0 ? theme.border : theme.accent,
                          opacity,
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Mastery by Tag / Subject */}
              <div className="p-4 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                <div className="font-bold text-xs" style={{ color: theme.heading }}>
                  Taux de maîtrise par matière / tag
                </div>
                {(() => {
                  const tagBuckets = new Map<string, { total: number; attempts: number; correct: number }>();
                  for (const c of allScopeCards) {
                    const noteObj = notes.find((n) => n.id === c.noteId);
                    const tags = noteObj && noteObj.tags.length > 0 ? noteObj.tags : ['Sans tag'];
                    const outc = outcomesMap[c.id];
                    for (const t of tags) {
                      const b = tagBuckets.get(t) ?? { total: 0, attempts: 0, correct: 0 };
                      b.total += 1;
                      if (outc) {
                        b.attempts += outc.attempts;
                        b.correct += outc.correctCount;
                      }
                      tagBuckets.set(t, b);
                    }
                  }
                  const rows = Array.from(tagBuckets.entries()).slice(0, 12);
                  if (rows.length === 0) return <div className="opacity-65">Aucune carte trouvée.</div>;
                  return (
                    <div className="space-y-2">
                      {rows.map(([tag, st]) => {
                        const pct = st.attempts > 0 ? Math.round((st.correct / st.attempts) * 100) : 100;
                        return (
                          <div key={tag} className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="font-semibold">#{tag} ({st.total} cartes)</span>
                              <span className="font-mono">{st.attempts > 0 ? `${pct}% (${st.correct}/${st.attempts})` : 'Pas encore révisé'}</span>
                            </div>
                            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: theme.border }}>
                              <div className="h-full" style={{ width: `${st.attempts > 0 ? pct : 0}%`, background: pct >= 75 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444' }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Weak Cards Drill */}
              <div className="p-4 rounded-xl border flex flex-wrap items-center justify-between gap-2" style={{ background: theme.appBg, borderColor: weakCount > 0 ? '#ef4444' : theme.border }}>
                <div>
                  <div className="font-bold text-xs" style={{ color: theme.heading }}>
                    Paquet ciblé « Points faibles » ({weakCount} carte(s))
                  </div>
                  <div className="text-[11px] opacity-75">
                    Regroupe automatiquement toutes les cartes ou QCM ratés (&lt; 65 % ou bouton « À revoir / Difficile »).
                  </div>
                </div>
                <button
                  type="button"
                  disabled={weakCount === 0}
                  onClick={() => {
                    setWeakOnly(true);
                    setStudyMode('sm2');
                    setCardIdx(0);
                    resetQuestionUi();
                  }}
                  className="px-3.5 py-2 rounded-xl text-white font-semibold cursor-pointer disabled:opacity-40"
                  style={{ background: '#ef4444' }}
                >
                  Réviser mes points faibles →
                </button>
              </div>
            </div>
          ) : studyMode === 'create' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: theme.border, background: theme.appBg }}>
                  <button
                    type="button"
                    onClick={() => setCreateKind('qcm')}
                    className="px-3 py-1 rounded font-semibold cursor-pointer"
                    style={{ background: createKind === 'qcm' ? theme.accent : 'transparent', color: createKind === 'qcm' ? '#fff' : theme.muted }}
                  >
                    QCM personnalisé (interactif)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateKind('qa')}
                    className="px-3 py-1 rounded font-semibold cursor-pointer"
                    style={{ background: createKind === 'qa' ? theme.accent : 'transparent', color: createKind === 'qa' ? '#fff' : theme.muted }}
                  >
                    Flashcard Recto :: Verso
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateKind('cloze')}
                    className="px-3 py-1 rounded font-semibold cursor-pointer"
                    style={{ background: createKind === 'cloze' ? theme.accent : 'transparent', color: createKind === 'cloze' ? '#fff' : theme.muted }}
                  >
                    Texte à trous {'{{...}}'}
                  </button>
                </div>
                {!activeNoteId && (
                  <span className="text-[11px] font-medium" style={{ color: '#ef4444' }}>
                    Ouvrez une note pour pouvoir y insérer ce contenu.
                  </span>
                )}
              </div>

              {createKind === 'qcm' && (
                <div className="rounded-2xl border p-4 space-y-3" style={{ background: theme.appBg, borderColor: theme.border }}>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="font-semibold text-[11.5px]" style={{ color: theme.heading }}>
                        Question (LaTeX accepté avec $...$)
                      </label>
                      <div className="flex items-center gap-1">
                        {['$x^2$', '$\\frac{a}{b}$', '$\\ln(x)$', '$e^x$'].map((snip) => (
                          <button
                            key={snip}
                            type="button"
                            onClick={() => setDraftQcmQuestion((q) => (q ? `${q} ${snip}` : snip))}
                            className="px-1.5 py-0.5 rounded border text-[10px] font-mono cursor-pointer hover:opacity-85"
                            style={{ borderColor: theme.border, background: theme.cardBg, color: theme.accent }}
                          >
                            {snip}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={draftQcmQuestion}
                      onChange={(e) => setDraftQcmQuestion(e.target.value)}
                      placeholder="Ex: Quelle est la dérivée de $\ln(x)$ sur $]0, +\infty[$ ?"
                      className="w-full px-3 py-2 rounded-xl border bg-transparent outline-none text-xs"
                      style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[11.5px]" style={{ color: theme.heading }}>
                        Choix de réponse (cochez une ou plusieurs bonnes réponses)
                      </span>
                      {draftQcmOptions.length < 8 && (
                        <button
                          type="button"
                          onClick={() => setDraftQcmOptions((prev) => [...prev, { text: '', isCorrect: false }])}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-85"
                          style={{ borderColor: theme.border, background: theme.cardBg, color: theme.accent }}
                        >
                          <Plus className="w-3 h-3" /> Ajouter un choix
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {draftQcmOptions.map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftQcmOptions((prev) =>
                                prev.map((o, oi) => (oi === idx ? { ...o, isCorrect: !o.isCorrect } : o)),
                              )
                            }
                            title={opt.isCorrect ? 'Bonne réponse (cliquer pour décocher)' : 'Marquer comme bonne réponse'}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold shrink-0 cursor-pointer transition-colors"
                            style={
                              opt.isCorrect
                                ? {
                                    borderColor: '#10b981',
                                    background: 'rgba(16,185,129,0.16)',
                                    color: '#10b981',
                                  }
                                : {
                                    borderColor: theme.border,
                                    background: theme.cardBg,
                                    color: theme.muted,
                                  }
                            }
                          >
                            <Check className="w-3 h-3" />
                            {String.fromCharCode(65 + idx)}
                          </button>
                          <input
                            type="text"
                            value={opt.text}
                            onChange={(e) =>
                              setDraftQcmOptions((prev) =>
                                prev.map((o, oi) => (oi === idx ? { ...o, text: e.target.value } : o)),
                              )
                            }
                            placeholder={`Choix ${String.fromCharCode(65 + idx)} (ex: $\\frac{1}{x}$)`}
                            className="flex-1 px-3 py-1.5 rounded-lg border outline-none text-xs"
                            style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
                          />
                          {draftQcmOptions.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraftQcmOptions((prev) => prev.filter((_, oi) => oi !== idx))
                              }
                              className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                              style={{ borderColor: theme.border, color: theme.muted }}
                              title="Supprimer ce choix"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-[11.5px]" style={{ color: theme.heading }}>
                      Explication affichée après réponse (optionnel)
                    </label>
                    <input
                      type="text"
                      value={draftQcmExplanation}
                      onChange={(e) => setDraftQcmExplanation(e.target.value)}
                      placeholder="Ex: Sur ]0,+∞[, la dérivée usuelle de ln(x) est 1/x."
                      className="w-full px-3 py-1.5 rounded-xl border outline-none text-xs"
                      style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
                    />
                  </div>
                </div>
              )}

              {createKind === 'qa' && (
                <div className="rounded-2xl border p-4 space-y-3" style={{ background: theme.appBg, borderColor: theme.border }}>
                  <div className="space-y-1">
                    <label className="font-semibold text-[11.5px]" style={{ color: theme.heading }}>Question (Recto)</label>
                    <input
                      type="text"
                      value={draftQaQuestion}
                      onChange={(e) => setDraftQaQuestion(e.target.value)}
                      placeholder="Ex: Quelle est la dérivée de $x^2$ ?"
                      className="w-full px-3 py-2 rounded-xl border outline-none text-xs"
                      style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-[11.5px]" style={{ color: theme.heading }}>Réponse (Verso)</label>
                    <input
                      type="text"
                      value={draftQaAnswer}
                      onChange={(e) => setDraftQaAnswer(e.target.value)}
                      placeholder="Ex: $2x$"
                      className="w-full px-3 py-2 rounded-xl border outline-none text-xs"
                      style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
                    />
                  </div>
                </div>
              )}

              {createKind === 'cloze' && (
                <div className="rounded-2xl border p-4 space-y-3" style={{ background: theme.appBg, borderColor: theme.border }}>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="font-semibold text-[11px]" style={{ color: theme.heading }}>Début de phrase</label>
                      <input
                        type="text"
                        value={draftClozeBefore}
                        onChange={(e) => setDraftClozeBefore(e.target.value)}
                        placeholder="Ex: La dérivée de $\ln(x)$ est"
                        className="w-full px-2.5 py-1.5 rounded-lg border outline-none text-xs"
                        style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold text-[11px]" style={{ color: theme.accent }}>Mot / Formule à masquer</label>
                      <input
                        type="text"
                        value={draftClozeMissing}
                        onChange={(e) => setDraftClozeMissing(e.target.value)}
                        placeholder="Ex: 1/x"
                        className="w-full px-2.5 py-1.5 rounded-lg border outline-none text-xs font-semibold"
                        style={{ borderColor: theme.accent, background: theme.cardBg, color: theme.heading }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold text-[11px]" style={{ color: theme.heading }}>Suite de phrase</label>
                      <input
                        type="text"
                        value={draftClozeAfter}
                        onChange={(e) => setDraftClozeAfter(e.target.value)}
                        placeholder="Ex: sur $]0,+\infty[$."
                        className="w-full px-2.5 py-1.5 rounded-lg border outline-none text-xs"
                        style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={!activeNoteId || !buildCreatedMarkdown()}
                  onClick={() => handleInsertCreated(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-semibold cursor-pointer disabled:opacity-40 hover:opacity-90"
                  style={{ borderColor: theme.accent, color: theme.accent, background: theme.appBg }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter à la note (et en créer un autre)
                </button>
                <button
                  type="button"
                  disabled={!activeNoteId || !buildCreatedMarkdown()}
                  onClick={() => handleInsertCreated(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white font-semibold cursor-pointer disabled:opacity-40 hover:opacity-95"
                  style={{ background: theme.accent }}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Insérer &amp; Réagir dans la note
                </button>
              </div>
            </div>
          ) : !current ? (
            <div className="p-6 rounded-xl border text-center space-y-3" style={{ background: theme.appBg, borderColor: theme.border }}>
              <Sparkles className="w-7 h-7 mx-auto" style={{ color: theme.accent }} />
              <div className="font-bold text-sm" style={{ color: theme.heading }}>
                Aucune flashcard ou QCM trouvé
              </div>
              <p className="opacity-75 max-w-md mx-auto leading-relaxed">
                Créez un QCM interactif ci-dessous ou ajoutez dans vos notes des paires <code className="font-mono px-1 rounded" style={{ background: theme.cardBg }}>Question :: Réponse</code>, des trous <code className="font-mono">{'{{mot clé}}'}</code> ou des blocs <code className="font-mono">```qcm</code>.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setStudyMode('create')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-white font-semibold cursor-pointer"
                  style={{ background: theme.accent }}
                >
                  <Plus className="w-3.5 h-3.5" /> Créer mon propre QCM / Carte
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onInsertSampleCard('\nQuelle est la dérivée de $x^2$ ? :: $2x$\nLa dérivée de $\\ln(x)$ est {{1/x}} sur $]0,+\\infty[$.\n');
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer"
                  style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
                >
                  Insérer des exemples
                </button>
              </div>
            </div>
          ) : studyMode === 'exam' && !examRunning && !examFinished ? (
            <div className="p-6 rounded-2xl border space-y-4" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div className="text-center space-y-2">
                <Clock className="w-8 h-8 mx-auto" style={{ color: theme.accent }} />
                <div className="text-base font-bold" style={{ color: theme.heading }}>
                  Épreuve Blanche Multi-Dossiers (QCM + Dossiers Progressifs / 20)
                </div>
                <p className="opacity-80">
                  {cards.length} question(s) sélectionnées · Durée : {examMinutes} minutes · Barème par discordances sur 20.
                </p>
              </div>

              {availableExamFolders.length > 0 && (
                <div className="p-3.5 rounded-xl border space-y-2" style={{ background: theme.cardBg, borderColor: theme.border }}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold" style={{ color: theme.heading }}>
                      Filtrer les dossiers / items ({examFolderIds.length === 0 ? 'Tous' : `${examFolderIds.length} sélectionné(s)`})
                    </span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={examDpQcmOnly}
                        onChange={(e) => { setExamDpQcmOnly(e.target.checked); setCardIdx(0); }}
                      />
                      <span>Uniquement DP + QCM (Concours)</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setExamFolderIds([]); setCardIdx(0); }}
                      className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                      style={{
                        borderColor: examFolderIds.length === 0 ? theme.accent : theme.border,
                        background: examFolderIds.length === 0 ? theme.accentSoft : 'transparent',
                        color: examFolderIds.length === 0 ? theme.accent : theme.text,
                      }}
                    >
                      Tous les dossiers
                    </button>
                    {availableExamFolders.map((f) => {
                      const active = examFolderIds.includes(f.id);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setExamFolderIds((prev) =>
                              prev.includes(f.id) ? prev.filter((x) => x !== f.id) : [...prev, f.id],
                            );
                            setCardIdx(0);
                          }}
                          className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                          style={{
                            borderColor: active ? theme.accent : theme.border,
                            background: active ? theme.accentSoft : 'transparent',
                            color: active ? theme.accent : theme.text,
                          }}
                        >
                          {active ? '✓ ' : ''}{f.name} ({f.count})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="text-center">
                <button
                  type="button"
                  disabled={cards.length === 0}
                  onClick={startExam}
                  className="px-5 py-2 rounded-xl text-white font-semibold cursor-pointer disabled:opacity-40"
                  style={{ background: theme.accent }}
                >
                  Lancer l&apos;épreuve ({cards.length} questions)
                </button>
              </div>
            </div>
          ) : studyMode === 'exam' && examFinished ? (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl border text-center space-y-2" style={{ background: theme.appBg, borderColor: theme.accent }}>
                <Award className="w-8 h-8 mx-auto" style={{ color: '#f59e0b' }} />
                <div className="text-2xl font-extrabold font-mono" style={{ color: theme.accent }}>
                  {examScoreOutOf20} / 20
                </div>
                <div className="text-sm font-bold" style={{ color: theme.heading }}>
                  {examScoreCount} / {Math.max(1, examAttempts.length)} sans faute ({Math.round((examScoreCount / Math.max(1, examAttempts.length)) * 100)}%)
                  {examTotalPoints !== examScoreCount && (
                    <span className="ml-2 text-xs font-mono" style={{ color: theme.accent }}>
                      · Score pondéré discordances : {examTotalPoints} pts
                    </span>
                  )}
                </div>
                <div className="text-[11px] opacity-75">
                  Temps restant : {formatTimerSec(examRemainingSec)}
                </div>
              </div>
              {examTagBreakdown.length > 0 && (
                <div className="p-3.5 rounded-xl border space-y-2" style={{ background: theme.appBg, borderColor: theme.border }}>
                  <div className="font-bold text-[11.5px]" style={{ color: theme.heading }}>
                    Bilan par discipline / matière
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {examTagBreakdown.map((b) => (
                      <div key={b.discipline} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[11px]" style={{ background: theme.cardBg, borderColor: theme.border }}>
                        <span className="font-semibold truncate">{b.discipline}</span>
                        <span className="font-mono font-bold" style={{ color: b.outOf20 >= 12 ? '#10b981' : b.outOf20 >= 8 ? '#f59e0b' : '#ef4444' }}>
                          {b.outOf20}/20 ({b.pct}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="space-y-2">
                {examAttempts.map((att, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border flex flex-col gap-1"
                    style={{
                      background: theme.appBg,
                      borderColor: att.correct ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.45)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span>{idx + 1}. {renderRichText(att.card.question)}</span>
                      <span className={att.correct ? 'text-emerald-400' : 'text-rose-400'}>
                        {att.correct ? '✓ Juste' : '✕ Faux'}
                      </span>
                    </div>
                    <div className="text-[11px] opacity-80">
                      Votre réponse : <strong>{att.userAnswer || '—'}</strong> · Attendu : <strong style={{ color: theme.accent }}>{renderRichText(att.card.answer)}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : studyMode === 'sm2' ? (
            <>
              <div className="flex items-center justify-between text-[11px] opacity-70">
                <span>
                  Source : <strong>{current.noteTitle}</strong>
                  {current.kind === 'cloze' && ' · Texte à trous'}
                </span>
                <span>Carte {Math.min(cardIdx + 1, cards.length)} / {cards.length}</span>
              </div>

              <div
                className="min-h-[170px] rounded-2xl border p-6 flex flex-col items-center justify-center text-center space-y-4"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <div className="text-base font-bold" style={{ color: theme.heading }}>
                  {renderRichText(current.question)}
                </div>
                {current.kind === 'occlusion' && renderOcclusionStage(current, revealed)}

                {revealed ? (
                  <div className="pt-4 border-t w-full text-sm" style={{ borderColor: theme.border }}>
                    {renderRichText(current.answer)}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="px-4 py-2 rounded-xl text-white font-semibold cursor-pointer"
                    style={{ background: theme.accent }}
                  >
                    Afficher la réponse
                  </button>
                )}
              </div>

              {revealed && (
                <div className="grid grid-cols-4 gap-2">
                  <button type="button" onClick={() => gradeCard(0)} className="py-2 rounded-xl border border-rose-500/40 text-rose-400 font-semibold cursor-pointer inline-flex items-center justify-center gap-1">
                    <RotateCcw className="w-3 h-3" /> À revoir
                  </button>
                  <button type="button" onClick={() => gradeCard(1)} className="py-2 rounded-xl border border-amber-500/40 text-amber-300 font-semibold cursor-pointer">
                    Difficile
                  </button>
                  <button type="button" onClick={() => gradeCard(2)} className="py-2 rounded-xl border border-sky-500/40 text-sky-300 font-semibold cursor-pointer">
                    Bien
                  </button>
                  <button type="button" onClick={() => gradeCard(3)} className="py-2 rounded-xl border border-emerald-500/40 text-emerald-300 font-semibold cursor-pointer inline-flex items-center justify-center gap-1">
                    <Check className="w-3 h-3" /> Facile
                  </button>
                </div>
              )}
            </>
          ) : (
            /* Quiz QCM & Cloze Mode (also used inside running Exam) */
            <>
              <div className="flex items-center justify-between text-[11px] opacity-70">
                <span>
                  Source : <strong>{current.noteTitle}</strong> · {current.kind === 'cloze' ? 'Texte à trous (saisie libre ou QCM)' : 'QCM'}
                </span>
                <span>Question {Math.min(cardIdx + 1, cards.length)} / {cards.length}</span>
              </div>

              <div className="rounded-2xl border p-6 space-y-4" style={{ background: theme.appBg, borderColor: theme.border }}>
                <div className="text-base font-bold text-center" style={{ color: theme.heading }}>
                  {renderRichText(current.question)}
                </div>
                {current.kind === 'occlusion' && renderOcclusionStage(current, Boolean(quizFeedback))}

                {current.kind === 'cloze' && (
                  <div className="flex items-center gap-2 max-w-md mx-auto">
                    <input
                      type="text"
                      value={clozeInput}
                      disabled={Boolean(quizFeedback)}
                      onChange={(e) => setClozeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && clozeInput.trim()) {
                          e.preventDefault();
                          submitAnswer(clozeInput);
                        }
                      }}
                      placeholder="Tapez le mot ou la formule manquante..."
                      className="flex-1 px-3 py-2 rounded-xl border bg-transparent outline-none"
                      style={{ borderColor: theme.border, color: theme.text }}
                    />
                    <button
                      type="button"
                      disabled={!clozeInput.trim() || Boolean(quizFeedback)}
                      onClick={() => submitAnswer(clozeInput)}
                      className="px-3 py-2 rounded-xl text-white font-semibold disabled:opacity-40 cursor-pointer"
                      style={{ background: theme.accent }}
                    >
                      Valider
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {qcmChoices.map((choice, cIdx) => {
                    const isMultiQcm = Boolean(current.correctChoices && current.correctChoices.length > 1);
                    const isPicked = isMultiQcm
                      ? selectedMultiChoices.includes(choice)
                      : selectedChoice === choice;
                    const isTarget =
                      current.correctChoices && current.correctChoices.length > 0
                        ? current.correctChoices.some((c) => c.trim().toLowerCase() === choice.trim().toLowerCase())
                        : choice.trim().toLowerCase() === current.answer.trim().toLowerCase();
                    let borderCol = theme.border;
                    let bgCol = theme.cardBg;
                    if (!quizFeedback && isMultiQcm && isPicked) {
                      borderCol = theme.accent;
                      bgCol = theme.accentSoft;
                    } else if (quizFeedback) {
                      if (isTarget) {
                        borderCol = '#10b981';
                        bgCol = 'rgba(16,185,129,0.14)';
                      } else if (isPicked && !isTarget) {
                        borderCol = '#ef4444';
                        bgCol = 'rgba(239,68,68,0.14)';
                      }
                    }
                    return (
                      <button
                        key={`${cIdx}-${choice}`}
                        type="button"
                        disabled={Boolean(quizFeedback)}
                        onClick={() => {
                          if (isMultiQcm) {
                            setSelectedMultiChoices((prev) =>
                              prev.includes(choice) ? prev.filter((x) => x !== choice) : [...prev, choice],
                            );
                          } else {
                            submitAnswer(choice);
                          }
                        }}
                        className="p-3 rounded-xl border text-left transition-colors cursor-pointer hover:opacity-90"
                        style={{ borderColor: borderCol, background: bgCol }}
                      >
                        <span className="font-mono font-bold mr-2 opacity-60">{String.fromCharCode(65 + cIdx)}.</span>
                        {renderRichText(choice)}
                      </button>
                    );
                  })}
                </div>

                {current.correctChoices && current.correctChoices.length > 1 && !quizFeedback && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={selectedMultiChoices.length === 0}
                      onClick={submitMultiQcmAnswer}
                      className="px-4 py-1.5 rounded-xl text-white font-semibold disabled:opacity-40 cursor-pointer"
                      style={{ background: theme.accent }}
                    >
                      Valider mes choix ({selectedMultiChoices.length})
                    </button>
                  </div>
                )}

                {quizFeedback && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: theme.border }}>
                    <div className="space-y-0.5">
                      <span className={`font-bold ${quizFeedback.correct ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {quizFeedback.correct
                          ? '✓ Bonne réponse !'
                          : `✕ Attendu : ${quizFeedback.expected}`}
                      </span>
                      {current.explanation && (
                        <div className="text-[11px] opacity-85">
                          <strong>Explication :</strong> {renderRichText(current.explanation)}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={goNextQuizOrExam}
                      className="px-4 py-1.5 rounded-xl text-white font-semibold cursor-pointer"
                      style={{ background: theme.accent }}
                    >
                      {studyMode === 'exam' && cardIdx + 1 >= cards.length ? 'Terminer et voir le score' : 'Question suivante →'}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

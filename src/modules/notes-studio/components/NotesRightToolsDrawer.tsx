import React from 'react';
import {
  AlarmClock,
  BookOpen,
  Brain,
  CheckSquare,
  Command,
  FilePlus2,
  FolderInput,
  FolderSync,
  GitBranch,
  Kanban,
  Layers,
  LayoutTemplate,
  Lock,
  Maximize2,
  Minimize2,
  PanelRightClose,
  Pen,
  Stethoscope,
  Terminal,
  Volume2,
  X,
} from 'lucide-react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { PomodoroStudyWidget } from './PomodoroStudyWidget';

interface NotesRightToolsDrawerProps {
  theme: NotesThemePreset;
  activeSubjectHint?: string | null;
  externalMdMode: boolean;
  zenMode: boolean;
  dueRemindersCount: number;
  nextReminderLabel?: string;
  onJumpToReminder: () => void;
  onCreateNote: () => void;
  onImportFile: () => void;
  onOpenTemplates: () => void;
  onOpenGraph: () => void;
  onOpenGlobalTasks: () => void;
  onOpenDatabase: () => void;
  onOpenCanvas: () => void;
  onOpenVaultSync: () => void;
  onOpenFlashcards: () => void;
  onOpenLessons: () => void;
  onOpenDevopsLessons?: () => void;
  onOpenMedicalStudio: () => void;
  onOpenImageOcclusion: () => void;
  onOpenPageStyle?: () => void;
  onOpenInkNotebook?: () => void;
  onOpenAudioReader: () => void;
  onOpenCommandPalette: () => void;
  onLockAll: () => void;
  onToggleZen: () => void;
  onClose: () => void;
}

export const NotesRightToolsDrawer: React.FC<NotesRightToolsDrawerProps> = ({
  theme,
  activeSubjectHint,
  externalMdMode,
  zenMode,
  dueRemindersCount,
  nextReminderLabel,
  onJumpToReminder,
  onCreateNote,
  onImportFile,
  onOpenTemplates,
  onOpenGraph,
  onOpenGlobalTasks,
  onOpenDatabase,
  onOpenCanvas,
  onOpenVaultSync,
  onOpenFlashcards,
  onOpenLessons,
  onOpenDevopsLessons,
  onOpenMedicalStudio,
  onOpenImageOcclusion,
  onOpenPageStyle,
  onOpenInkNotebook,
  onOpenAudioReader,
  onOpenCommandPalette,
  onLockAll,
  onToggleZen,
  onClose,
}) => {
  const itemClass =
    'w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left text-xs font-medium cursor-pointer hover:opacity-85 transition-opacity';

  return (
    <aside
      data-notes-right-tools="1"
      className="w-60 shrink-0 border-l flex flex-col min-h-0 max-md:absolute max-md:right-0 max-md:top-0 max-md:bottom-0 max-md:z-30 max-md:shadow-2xl"
      style={{ background: theme.sidebarBg, borderColor: theme.border, color: theme.text }}
    >
      <div
        className="px-3 py-2 border-b flex items-center justify-between gap-2 shrink-0"
        style={{ borderColor: theme.border }}
      >
        <div className="flex items-center gap-1.5 font-semibold text-xs" style={{ color: theme.heading }}>
          <PanelRightClose className="w-3.5 h-3.5" style={{ color: theme.accent }} />
          <span>Outils &amp; Vues</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
          style={{ color: theme.muted }}
          title="Replier le panneau droit"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-4">
        <PomodoroStudyWidget theme={theme} activeSubjectHint={activeSubjectHint} />

        {/* Création & Import */}
        <div className="space-y-1.5">
          <div className="px-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: theme.muted }}>
            Création &amp; Import
          </div>
          <button
            type="button"
            onClick={onCreateNote}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
            style={{ background: theme.accent }}
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Nouvelle note</span>
          </button>

          <button
            type="button"
            onClick={onImportFile}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Importer (.md, .txt, .html, .textbundle)"
          >
            <FolderInput className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Importer une note</span>
          </button>

          <button
            type="button"
            onClick={onOpenTemplates}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Modèles de notes & création rapide"
          >
            <LayoutTemplate className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Modèles de notes</span>
          </button>

          {dueRemindersCount > 0 && (
            <button
              type="button"
              onClick={onJumpToReminder}
              className={itemClass}
              style={{ borderColor: theme.accent, background: theme.accentSoft, color: theme.accent }}
              title={nextReminderLabel ? `Rappel : ${nextReminderLabel}` : 'Rappels programmés (@remind)'}
            >
              <AlarmClock className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate flex-1">Rappels (@remind)</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-black/20">
                {dueRemindersCount}
              </span>
            </button>
          )}
        </div>

        {/* Vues & Connaissances */}
        <div className="space-y-1.5">
          <div className="px-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: theme.muted }}>
            Vues &amp; Productivité
          </div>
          <button
            type="button"
            onClick={onOpenGraph}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Graphe de connaissances interactif (WikiLinks & #Tags)"
          >
            <GitBranch className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Graphe Wiki</span>
          </button>

          <button
            type="button"
            onClick={onOpenGlobalTasks}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Tableau global de toutes les tâches"
          >
            <CheckSquare className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Tâches globales</span>
          </button>

          <button
            type="button"
            onClick={onOpenDatabase}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Bases de données relationnelles (Tableau, Kanban, Calendrier, Timeline, Galerie, Graphiques, Formulaire)"
          >
            <Kanban className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Bases &amp; Kanban</span>
          </button>

          <button
            type="button"
            onClick={onOpenCanvas}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Tableau blanc spatial infini (Canvas)"
          >
            <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Canvas infini</span>
          </button>

          <button
            type="button"
            onClick={onOpenFlashcards}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Flashcards & répétition espacée SM-2 (Question :: Réponse)"
          >
            <Brain className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Flashcards SM-2</span>
          </button>

          <button
            type="button"
            onClick={onOpenLessons}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Leçons complètes de Mathématiques (Fonctions, ln/exp, Complexes, Suites, Équa. diff.)"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Leçons &amp; Fiches Maths</span>
          </button>

          {onOpenDevopsLessons && (
            <button
              type="button"
              onClick={onOpenDevopsLessons}
              className={itemClass}
              style={{ borderColor: theme.border, background: theme.cardBg }}
              title="Formation exhaustive Docker, Dockerfile, Compose, Git, GitHub Actions, GitLab CI, Zero-Downtime & DevSecOps"
            >
              <Terminal className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
              <span className="truncate">Cours Docker &amp; CI/CD (12)</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenMedicalStudio}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Calculateurs cliniques (Glasgow, DFG, Wells, qSOFA, CHA2DS2-VASc, Apgar), Gaz du Sang & Constantes Biologiques"
          >
            <Stethoscope className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Atelier Clinique &amp; Bio</span>
          </button>

          <button
            type="button"
            onClick={onOpenImageOcclusion}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Masquer des zones sur une planche d'anatomie/histologie (cartes SM-2 automatiques)"
          >
            <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Image Occlusion (Anat.)</span>
          </button>

          {onOpenPageStyle && (
            <button
              type="button"
              onClick={onOpenPageStyle}
              className={itemClass}
              style={{ borderColor: theme.border, background: theme.cardBg }}
              title="Basculer Continu / Mode Pages & choisir le type de papier (Séyès, Cornell, A4...)"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
              <span className="truncate">Types de Pages &amp; Formats</span>
            </button>
          )}

          {onOpenInkNotebook && (
            <button
              type="button"
              onClick={onOpenInkNotebook}
              className={itemClass}
              style={{ borderColor: theme.border, background: theme.cardBg }}
              title="Cahier Manuscrit multi-pages au stylet / souris avec export PDF"
            >
              <Pen className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
              <span className="truncate">Cahier Stylet Multi-Pages</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAudioReader}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Écouter la note à voix haute (Text-to-Speech natif + choix de voix & vitesse)"
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Lecture Audio (TTS)</span>
          </button>
        </div>

        {/* Coffre & Contrôle */}
        <div className="space-y-1.5">
          <div className="px-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: theme.muted }}>
            Coffre &amp; Contrôle
          </div>
          <button
            type="button"
            onClick={onOpenVaultSync}
            className={itemClass}
            style={{
              borderColor: externalMdMode ? theme.accent : theme.border,
              background: externalMdMode ? theme.accentSoft : theme.cardBg,
              color: externalMdMode ? theme.accent : theme.text,
            }}
            title="Ouvrir un dossier local .md, importer un coffre Dossier/ZIP ou synchroniser (Git / WebDAV / Gist)"
          >
            <FolderSync className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">{externalMdMode ? 'Dossier .md · Sync' : 'Coffre .md & Sync'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCommandPalette}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Palette de commandes & Quick Switcher (Ctrl+K / Ctrl+P)"
          >
            <Command className="w-3.5 h-3.5 shrink-0" style={{ color: theme.text }} />
            <span className="truncate flex-1">Palette commandes</span>
            <span className="text-[10px] opacity-60">Ctrl+K</span>
          </button>

          <button
            type="button"
            onClick={onLockAll}
            className={itemClass}
            style={{ borderColor: theme.border, background: theme.cardBg }}
            title="Tout verrouiller (confidentialité immédiate)"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
            <span className="truncate">Tout verrouiller</span>
          </button>

          <button
            type="button"
            onClick={onToggleZen}
            className={itemClass}
            style={{
              borderColor: zenMode ? theme.accent : theme.border,
              color: zenMode ? theme.accent : theme.text,
              background: zenMode ? theme.accentSoft : theme.cardBg,
            }}
            title="Mode Focus Zen sans distraction (Ctrl+Shift+F)"
          >
            {zenMode ? <Minimize2 className="w-3.5 h-3.5 shrink-0" /> : <Maximize2 className="w-3.5 h-3.5 shrink-0" />}
            <span className="truncate flex-1">Mode Focus Zen</span>
            <span className="text-[10px] opacity-60">Ctrl+Shift+F</span>
          </button>
        </div>
      </div>
    </aside>
  );
};

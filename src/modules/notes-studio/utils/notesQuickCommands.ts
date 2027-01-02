import type { NotesQuickCommand } from '../components/NotesCommandPalette';

export interface BuildQuickCommandsDeps {
  createNote: () => void;
  openJournalToday: () => void;
  openDatabase: () => void;
  openCanvas: () => void;
  toggleBlocksMode: () => void;
  toggleFullscreenMode: () => void;
  toggleCommentsDrawer: () => void;
  toggleCoverPicker: () => void;
  openGraph: () => void;
  openGlobalTasks: () => void;
  openFlashcards: () => void;
  openMedicalStudio: () => void;
  openImageOcclusion: () => void;
  openLessons: () => void;
  openDevopsLessons: () => void;
  openPageStyle: () => void;
  openInkNotebook: () => void;
  openCasMode: (mode: 'complex' | 'sequence' | 'ode') => void;
  openSlideshow: () => void;
  openVoiceMemo: () => void;
  openAudioReader: () => void;
  openExport: () => void;
  openBackupZip: () => void;
  openVaultTab: (tab: 'vault' | 'git' | 'webdav' | 'gist') => void;
  openMaintenance: () => void;
  checkGithubUpdates: () => void;
  openSettings: () => void;
  toggleZenMode: () => void;
  triggerGlobalLock: () => void;
}

export function buildNotesQuickCommands(deps: BuildQuickCommandsDeps): NotesQuickCommand[] {
  return [
    { id: 'new-note', label: 'Nouvelle note', category: 'Création', shortcut: 'Ctrl+N', run: deps.createNote },
    { id: 'journal', label: 'Journal du jour', category: 'Création', run: deps.openJournalToday },
    { id: 'database', label: 'Ouvrir Bases Relationnelles / Kanban', category: 'Vues', run: deps.openDatabase },
    { id: 'canvas', label: 'Ouvrir Tableau Blanc Infini (Canvas)', category: 'Vues', run: deps.openCanvas },
    { id: 'blocks', label: 'Basculer Mode Blocs Drag & Drop', category: 'Édition', run: deps.toggleBlocksMode },
    { id: 'fullscreen', label: 'Plein écran / Focus maximal', category: 'Vues', shortcut: 'F11', run: deps.toggleFullscreenMode },
    { id: 'comments', label: 'Afficher / masquer Commentaires en marge', category: 'Collaboration', run: deps.toggleCommentsDrawer },
    { id: 'cover', label: 'Bannière de couverture & Icône de page', category: 'Apparence', run: deps.toggleCoverPicker },
    { id: 'graph', label: 'Graphe de connaissances', category: 'Vues', run: deps.openGraph },
    { id: 'tasks', label: 'Tableau global des tâches', category: 'Vues', run: deps.openGlobalTasks },
    { id: 'flashcards', label: 'Révision Flashcards (SM-2)', category: 'Étude', run: deps.openFlashcards },
    { id: 'medical-studio', label: 'Ouvrir Atelier Clinique, Scores & Constantes Bio', category: 'Médecine', run: deps.openMedicalStudio },
    { id: 'image-occlusion', label: 'Créer une Image Occlusion (Anatomie / Histologie)', category: 'Médecine', run: deps.openImageOcclusion },
    { id: 'math-lessons', label: 'Ouvrir Leçons & Cours de Maths (Complexes, Suites, Équa. Diff.)', category: 'Étude', run: deps.openLessons },
    { id: 'devops-lessons', label: 'Ouvrir Formation Complète Docker & CI/CD (12 modules)', category: 'Étude', run: deps.openDevopsLessons },
    { id: 'page-style', label: 'Mode Pages & Panoplie de Types de Pages (Séyès, Cornell, A4...)', category: 'Apparence', run: deps.openPageStyle },
    { id: 'ink-notebook', label: 'Ouvrir Cahier Manuscrit / Stylet Multi-Pages (Ink)', category: 'Vues', run: deps.openInkNotebook },
    { id: 'cas-complex', label: 'Calculatrice Nombres Complexes & Similitudes', category: 'Maths', run: () => deps.openCasMode('complex') },
    { id: 'cas-sequence', label: 'Calculatrice Suites Numériques (SA, SG, Récurrence)', category: 'Maths', run: () => deps.openCasMode('sequence') },
    { id: 'cas-ode', label: 'Résolveur Équations Différentielles (1er & 2nd ordre)', category: 'Maths', run: () => deps.openCasMode('ode') },
    { id: 'slideshow', label: 'Mode Diaporama / Présentation', category: 'Présentation', run: deps.openSlideshow },
    { id: 'voice-memo', label: 'Mémo vocal & Transcription Whisper', category: 'Audio', run: deps.openVoiceMemo },
    { id: 'audio-reader', label: 'Lecture Audio de la note (TTS)', category: 'Audio', run: deps.openAudioReader },
    { id: 'export', label: 'Exporter / Livre Wiki (.html, .pdf...)', category: 'Export', run: deps.openExport },
    { id: 'backup-zip', label: 'Sauvegarde ZIP (chiffrée optionnelle)', category: 'Sécurité', run: deps.openBackupZip },
    { id: 'vault-folder', label: 'Ouvrir un dossier local (.md) / Import ZIP massif', category: 'Coffre', run: () => deps.openVaultTab('vault') },
    { id: 'sync-git', label: 'Synchroniser le coffre avec Git', category: 'Synchronisation', run: () => deps.openVaultTab('git') },
    { id: 'sync-webdav', label: 'Synchroniser via WebDAV / Nextcloud', category: 'Synchronisation', run: () => deps.openVaultTab('webdav') },
    { id: 'publish-gist', label: 'Publier sur GitHub Gist', category: 'Partage', run: () => deps.openVaultTab('gist') },
    { id: 'maintenance', label: 'Audit & Maintenance du coffre', category: 'Maintenance', run: deps.openMaintenance },
    { id: 'updates', label: 'Vérifier les mises à jour GitHub', category: 'Système', run: deps.checkGithubUpdates },
    { id: 'settings', label: 'Paramètres & Thèmes Notes Pro', category: 'Réglages', run: deps.openSettings },
    { id: 'zen', label: 'Basculer Mode Focus Zen', category: 'Affichage', shortcut: 'Ctrl+Shift+F', run: deps.toggleZenMode },
    { id: 'lock-all', label: 'Tout verrouiller maintenant', category: 'Sécurité', run: deps.triggerGlobalLock },
  ];
}

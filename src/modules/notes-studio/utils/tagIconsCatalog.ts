// Catalogue de 260+ icônes et thèmes visuels (style Bear Pro) sans dépendance externe.

export interface TagIconEntry {
  id: string;
  label: string;
  glyph: string;
  category: string;
}

export const TAG_COLOR_PALETTE: string[] = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e',
  '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#94a3b8',
];

const ICON_GROUPS: Array<[string, Array<[string, string, string]>]> = [
  [
    'Travail & Projets',
    [
      ['briefcase', 'Travail', '💼'], ['folder', 'Dossier', '📁'], ['rocket', 'Lancement', '🚀'],
      ['target', 'Objectif', '🎯'], ['calendar', 'Agenda', '📅'], ['clock', 'Temps', '⏰'],
      ['check-square', 'Tâches', '☑️'], ['clipboard', 'Notes', '📋'], ['pin', 'Épinglé', '📌'],
      ['paperclip', 'Joint', '📎'], ['chart-up', 'Croissance', '📈'], ['chart-bar', 'Métriques', '📊'],
      ['Kanban', 'Sprint', '🗂️'], ['flag', 'Jalon', '🚩'], ['bell', 'Rappel', '🔔'],
      ['inbox', 'Boîte', '📥'], ['outbox', 'Envoi', '📤'], ['archive', 'Archive', '🗄️'],
      ['tag', 'Tag', '🏷️'], ['link', 'WikiLink', '🔗'], ['milestone', 'Étape', '🏁'],
      ['building', 'Entreprise', '🏢'], ['handshake', 'Client', '🤝'], ['presentation', 'Réunion', '📽️'],
      ['receipt', 'Facture', '🧾'], ['money', 'Budget', '💰'], ['bank', 'Finance', '🏦'],
      ['card', 'Paiement', '💳'], ['contract', 'Contrat', '📃'], ['stamp', 'Validé', '🪪'],
    ],
  ],
  [
    'Dev & Tech',
    [
      ['terminal', 'Terminal', '💻'], ['bug', 'Bug', '🐛'], ['wrench', 'Outils', '🔧'],
      ['gear', 'Config', '⚙️'], ['shield', 'Sécurité', '🛡️'], ['lock', 'Chiffré', '🔒'],
      ['key', 'Clé API', '🔑'], ['cpu', 'Système', '🖥️'], ['chip', 'Hardware', '🎛️'],
      ['database', 'SQL / BDD', '🗄️'], ['cloud', 'Cloud', '☁️'], ['globe', 'Web', '🌐'],
      ['satellite', 'Réseau', '📡'], ['plug', 'Plugin', '🔌'], ['battery', 'Énergie', '🔋'],
      ['magnet', 'Attrait', '🧲'], ['microchip', 'Rust / C', '🦀'], ['python', 'Python', '🐍'],
      ['git', 'Git Branch', '🌿'], ['package', 'Paquet', '📦'], ['test-tube', 'Test QA', '🧪'],
      ['microscope', 'Debug', '🔬'], ['telescope', 'Vision', '🔭'], ['robot', 'IA / LLM', '🤖'],
      ['sparkles', 'Auto / Magie', '✨'], ['zap', 'Rapide', '⚡'], ['flame', 'Urgent', '🔥'],
      ['code', 'Code', '🧩'], ['blocks', 'Modules', '🧱'], ['compass', 'Architecture', '🧭'],
    ],
  ],
  [
    'Écriture & Savoir',
    [
      ['feather', 'Écriture', '🪶'], ['pen', 'Stylo', '✒️'], ['pencil', 'Crayon', '✏️'],
      ['book', 'Livre', '📖'], ['books', 'Wiki', '📚'], ['notebook', 'Carnet', '📓'],
      ['journal', 'Journal', '📔'], ['scroll', 'Histoire', '📜'], ['newspaper', 'Article', '📰'],
      ['bookmark', 'Signet', '🔖'], ['graduation', 'Cours', '🎓'], ['lightbulb', 'Idée', '💡'],
      ['brain', 'Mémoire', '🧠'], ['math', 'Maths', '➗'], ['sigma', 'Formule', '∑'],
      ['pi', 'Pi', 'π'], ['ruler', 'Géométrie', '📐'], ['abacus', 'Calcul', '🧮'],
      ['globe-africa', 'Langues', '🌍'], ['translate', 'Traduction', '🗣️'], ['quote', 'Citation', '💬'],
      ['thought', 'Réflexion', '💭'], ['magnifying-glass', 'Recherche', '🔍'], ['map', 'Carte', '🗺️'],
      ['dictionary', 'Glossaire', '📕'], ['draft', 'Brouillon', '📝'], ['highlighter', 'Surligné', '🖍️'],
      ['ink', 'Encre', '🖋️'], ['label', 'Index', '📑'], ['award', 'Synthèse', '🏆'],
    ],
  ],
  [
    'Créatif & Médias',
    [
      ['palette', 'Design', '🎨'], ['brush', 'Croquis', '🖌️'], ['camera', 'Photo', '📷'],
      ['video', 'Vidéo', '🎬'], ['clapper', 'Tournage', '🎥'], ['music', 'Musique', '🎵'],
      ['headphones', 'Audio', '🎧'], ['mic', 'Voix / Podcast', '🎙️'], ['speaker', 'Son', '🔊'],
      ['image', 'Images', '🖼️'], ['film', 'Animation', '🎞️'], ['tv', 'Écran', '📺'],
      ['radio', 'Radio', '📻'], ['guitar', 'Guitare', '🎸'], ['piano', 'Piano', '🎹'],
      ['drum', 'Rythme', '🥁'], ['masks', 'Théâtre', '🎭'], ['ticket', 'Cinéma', '🎟️'],
      ['diamond', 'Gemme UI', '💎'], ['wand', 'Effet', '🪄'], ['mirror', 'Style', '🪞'],
      ['prism', 'Couleurs', '🌈'], ['star', 'Favori', '⭐'], ['crown', 'Pro', '👑'],
      ['heart', 'Coup de cœur', '❤️'], ['flower', 'Inspiration', '🌸'], ['origami', 'Craft', '🦢'],
      ['scissors', 'Découpe', '✂️'], ['thread', 'Broderie', '🧵'], ['yarn', 'Tissage', '🧶'],
    ],
  ],
  [
    'Vie Quotidienne & Courses',
    [
      ['home', 'Maison', '🏠'], ['cart', 'Courses', '🛒'], ['bag', 'Shopping', '🛍️'],
      ['gift', 'Cadeaux', '🎁'], ['coffee', 'Café', '☕'], ['tea', 'Thé', '🍵'],
      ['cooking', 'Recettes', '🍳'], ['plate', 'Repas', '🍽️'], ['pizza', 'Resto', '🍕'],
      ['apple', 'Fruits', '🍎'], ['bread', 'Boulangerie', '🥖'], ['cake', 'Pâtisserie', '🍰'],
      ['car', 'Voiture', '🚗'], ['train', 'Train', '🚆'], ['plane', 'Voyage', '✈️'],
      ['ship', 'Bateau', '🚢'], ['bike', 'Vélo', '🚲'], ['walk', 'Marche', '🚶'],
      ['suitcase', 'Valise', '🧳'], ['hotel', 'Hôtel', '🏨'], ['camping', 'Camping', '⛺'],
      ['beach', 'Vacances', '🏖️'], ['mountain', 'Montagne', '⛰️'], ['city', 'Ville', '🏙️'],
      ['bed', 'Sommeil', '🛏️'], ['cleaning', 'Ménage', '🧹'], ['tools-home', 'Bricolage', '🔨'],
      ['key-home', 'Appartement', '🗝️'], ['family', 'Famille', '👨‍👩‍👧'], ['pet', 'Animal', '🐾'],
    ],
  ],
  [
    'Santé, Sport & Bien-être',
    [
      ['run', 'Course', '🏃'], ['weight', 'Musculation', '🏋️'], ['yoga', 'Méditation', '🧘'],
      ['swim', 'Natation', '🏊'], ['soccer', 'Football', '⚽'], ['basketball', 'Basket', '🏀'],
      ['tennis', 'Tennis', '🎾'], ['medal', 'Record', '🏅'], ['trophy', 'Victoire', '🏆'],
      ['pill', 'Santé', '💊'], ['stethoscope', 'Médecin', '🩺'], ['dna', 'Biologie', '🧬'],
      ['pulse', 'Cardio', '💓'], ['sleep', 'Repos', '😴'], ['water', 'Hydratation', '💧'],
      ['sun', 'Matin', '☀️'], ['moon', 'Soir', '🌙'], ['leaf', 'Écologie', '🍃'],
      ['tree', 'Nature', '🌳'], ['seedling', 'Habitude', '🌱'], ['thermometer', 'Suivi', '🌡️'],
      ['bandage', 'Soin', '🩹'], ['salad', 'Nutrition', '🥗'], ['footprint', 'Pas', '👣'],
      ['lotus', 'Calme', '🪷'], ['hourglass', 'Focus', '⏳'], ['timer', 'Chrono', '⏱️'],
      ['smile', 'Humeur', '😊'], ['check', 'Accompli', '✅'], ['plus-med', 'Clinique', '🏥'],
    ],
  ],
  [
    'Sciences & Symboles',
    [
      ['atom', 'Physique', '⚛️'], ['flask', 'Chimie', '⚗️'], ['magnet-sci', 'Électro', '🔌'],
      ['planet', 'Astronomie', '🪐'], ['comet', 'Espace', '☄️'], ['volcano', 'Géologie', '🌋'],
      ['wave', 'Onde', '🌊'], ['snowflake', 'Hiver', '❄️'], ['cloud-rain', 'Météo', '🌧️'],
      ['tornado', 'Alerte', '🌪️'], ['rainbow-sym', 'Spectre', '🌈'], ['umbrella', 'Protection', '☂️'],
      ['anchor', 'Point d’ancrage', '⚓'], ['gear-sci', 'Mécanique', '⚙️'], ['balance', 'Droit', '⚖️'],
      ['gavel', 'Légal', '🔨'], ['shield-lock', 'Confidentiel', '🔐'], ['warning', 'Attention', '⚠️'],
      ['info', 'Info', 'ℹ️'], ['question', 'Question', '❓'], ['exclamation', 'Important', '❗'],
      ['infinity', 'Infini', '∞'], ['loop', 'Itération', '🔁'], ['shuffle', 'Hasard', '🔀'],
      ['up', 'Priorité haute', '⬆️'], ['down', 'Priorité basse', '⬇️'], ['circle-red', 'Rouge', '🔴'],
      ['circle-amber', 'Orange', '🟠'], ['circle-green', 'Vert', '🟢'], ['circle-blue', 'Bleu', '🔵'],
    ],
  ],
  [
    'Communication & Divers',
    [
      ['mail', 'Email', '📧'], ['phone', 'Appel', '📞'], ['chat', 'Discussion', '💬'],
      ['megaphone', 'Annonce', '📣'], ['handshake-c', 'Contact', '📇'], ['user', 'Profil', '👤'],
      ['team', 'Équipe', '👥'], ['gamepad', 'Jeux', '🎮'], ['dice', 'JDR', '🎲'],
      ['puzzle', 'Énigme', '🧩'], ['chess', 'Stratégie', '♟️'], ['cards', 'Cartes', '🃏'],
      ['watch', 'Montre', '⌚'], ['glasses', 'Lecture', '👓'], ['flashlight', 'Focus', '🔦'],
      ['candle', 'Soirée', '🕯️'], ['battery-full', 'Plein', '🔋'], ['radar', 'Veille', '📡'],
      ['radioactive', 'Risque', '☢️'], ['recycle', 'Recyclage', '♻️'], ['check-box', 'Case', '☑️'],
      ['cross', 'Annulé', '❌'], ['hash', 'Tag', '#'], ['at', 'Filtre @', '@'],
      ['star-gold', 'Étoile', '🌟'], ['sparkles-alt', 'Nouveau', '🆕'], ['bear', 'Ours', '🐻'],
      ['owl', 'Sagesse', '🦉'], ['fox', 'Astuce', '🦊'], ['wolf', 'Focus', '🐺'],
    ],
  ],
  [
    'Couleurs, États & Organisation',
    [
      ['circle-purple', 'Violet', '🟣'], ['circle-yellow', 'Jaune', '🟡'], ['square-blue', 'Bloc Bleu', '🟦'],
      ['square-green', 'Bloc Vert', '🟩'], ['square-red', 'Bloc Rouge', '🟥'], ['square-purple', 'Bloc Violet', '🟪'],
      ['triangle-up', 'Hausse', '🔺'], ['diamond-blue', 'Concept', '🔷'], ['diamond-orange', 'Alerte', '🔶'],
      ['folder-open', 'Ouvert', '📂'], ['ledger', 'Registre', '📒'], ['blue-book', 'Manuel', '📘'],
      ['green-book', 'Guide', '📗'], ['orange-book', 'Résumé', '📙'], ['spiral-pad', 'Bloc-notes', '🗒️'],
      ['spiral-cal', 'Planning', '🗓️'], ['bookmark-tabs', 'Onglets', '📑'], ['bell-off', 'Sourdine', '🔕'],
      ['lock-pen', 'Privé', '🔏'], ['unlock', 'Déverrouillé', '🔓'], ['pushpin', 'Fixé', '📍'],
      ['memo', 'Mémo', '📝'], ['ticket-tag', 'Coupon', '🎫'], ['globe-meridians', 'Réseau', '🌐'],
    ],
  ],
];

export const TAG_ICON_CATALOG: TagIconEntry[] = ICON_GROUPS.flatMap(([category, items]) =>
  items.map(([id, label, glyph]) => ({ id, label, glyph, category })),
);

export function getTagGlyph(iconId?: string): string {
  if (!iconId) return '#';
  const found = TAG_ICON_CATALOG.find((i) => i.id === iconId);
  return found ? found.glyph : '#';
}

export interface NotesThemePreset {
  id:
    | 'bear_dark'
    | 'paper_light'
    | 'sepia'
    | 'nord'
    | 'oled_contrast'
    | 'darcula'
    | 'dracula'
    | 'monokai'
    | 'one_dark'
    | 'tokyo_night'
    | 'gruvbox_dark'
    | 'catppuccin_mocha'
    | 'solarized_light';
  label: string;
  isDark: boolean;
  appBg: string;
  sidebarBg: string;
  listBg: string;
  editorBg: string;
  cardBg: string;
  border: string;
  text: string;
  muted: string;
  heading: string;
  accent: string;
  accentSoft: string;
  codeBg: string;
  highlightBg: string;
  highlightText: string;
}

export const NOTES_THEME_PRESETS: NotesThemePreset[] = [
  {
    id: 'bear_dark',
    label: 'Graphite Éditorial (Sombre)',
    isDark: true,
    appBg: '#16171b',
    sidebarBg: '#1b1d22',
    listBg: '#181a1f',
    editorBg: '#121317',
    cardBg: '#1e2026',
    border: 'rgba(255,255,255,0.09)',
    text: '#e8eaed',
    muted: '#9499a6',
    heading: '#ffffff',
    accent: '#ef4444',
    accentSoft: 'rgba(239,68,68,0.16)',
    codeBg: '#0b0c10',
    highlightBg: 'rgba(250,204,21,0.28)',
    highlightText: '#fef08a',
  },
  {
    id: 'paper_light',
    label: 'Papier Éditorial (Clair)',
    isDark: false,
    appBg: '#f8f9fb',
    sidebarBg: '#f1f3f6',
    listBg: '#f6f7f9',
    editorBg: '#ffffff',
    cardBg: '#f3f4f6',
    border: 'rgba(15,23,42,0.1)',
    text: '#1f2328',
    muted: '#64748b',
    heading: '#0f172a',
    accent: '#dc2626',
    accentSoft: 'rgba(220,38,38,0.1)',
    codeBg: '#f1f5f9',
    highlightBg: '#fef08a',
    highlightText: '#713f12',
  },
  {
    id: 'sepia',
    label: 'Sépia Doux (Lecture)',
    isDark: false,
    appBg: '#f4efe6',
    sidebarBg: '#ebe4d8',
    listBg: '#f0e9dd',
    editorBg: '#faf6ee',
    cardBg: '#eee7d9',
    border: 'rgba(92,70,40,0.14)',
    text: '#3b2f24',
    muted: '#7a6958',
    heading: '#231a12',
    accent: '#b45309',
    accentSoft: 'rgba(180,83,9,0.12)',
    codeBg: '#ede5d5',
    highlightBg: '#fde68a',
    highlightText: '#451a03',
  },
  {
    id: 'nord',
    label: 'Nord Arctique',
    isDark: true,
    appBg: '#242933',
    sidebarBg: '#2e3440',
    listBg: '#282d38',
    editorBg: '#1f242d',
    cardBg: '#323946',
    border: 'rgba(216,222,233,0.1)',
    text: '#eceff4',
    muted: '#9ba6b8',
    heading: '#88c0d0',
    accent: '#88c0d0',
    accentSoft: 'rgba(136,192,208,0.16)',
    codeBg: '#191d24',
    highlightBg: 'rgba(235,203,139,0.28)',
    highlightText: '#ebcb8b',
  },
  {
    id: 'oled_contrast',
    label: 'Contraste OLED Pur',
    isDark: true,
    appBg: '#050507',
    sidebarBg: '#09090d',
    listBg: '#07070b',
    editorBg: '#000000',
    cardBg: '#101016',
    border: 'rgba(255,255,255,0.14)',
    text: '#f8fafc',
    muted: '#a1a1aa',
    heading: '#ffffff',
    accent: '#f43f5e',
    accentSoft: 'rgba(244,63,94,0.2)',
    codeBg: '#0b0b10',
    highlightBg: 'rgba(253,224,71,0.34)',
    highlightText: '#fef9c3',
  },
  {
    id: 'darcula',
    label: 'Darcula Classic (JetBrains)',
    isDark: true,
    appBg: '#2b2b2b',
    sidebarBg: '#313335',
    listBg: '#2d2f31',
    editorBg: '#242424',
    cardBg: '#3c3f41',
    border: 'rgba(255,255,255,0.11)',
    text: '#a9b7c6',
    muted: '#808080',
    heading: '#ffc66d',
    accent: '#cc7832',
    accentSoft: 'rgba(204,120,50,0.20)',
    codeBg: '#1e1e1e',
    highlightBg: 'rgba(106,135,89,0.34)',
    highlightText: '#c5e1a5',
  },
  {
    id: 'dracula',
    label: 'Dracula Official',
    isDark: true,
    appBg: '#282a36',
    sidebarBg: '#21222c',
    listBg: '#252732',
    editorBg: '#1e1f29',
    cardBg: '#343746',
    border: 'rgba(189,147,249,0.18)',
    text: '#f8f8f2',
    muted: '#8b96b8',
    heading: '#ff79c6',
    accent: '#bd93f9',
    accentSoft: 'rgba(189,147,249,0.20)',
    codeBg: '#191a21',
    highlightBg: 'rgba(241,250,140,0.26)',
    highlightText: '#f1fa8c',
  },
  {
    id: 'monokai',
    label: 'Monokai Pro',
    isDark: true,
    appBg: '#272822',
    sidebarBg: '#22231e',
    listBg: '#252620',
    editorBg: '#1e1f1c',
    cardBg: '#32332c',
    border: 'rgba(255,255,255,0.11)',
    text: '#f8f8f2',
    muted: '#908e80',
    heading: '#a6e22e',
    accent: '#f92672',
    accentSoft: 'rgba(249,38,114,0.18)',
    codeBg: '#171814',
    highlightBg: 'rgba(230,219,116,0.28)',
    highlightText: '#e6db74',
  },
  {
    id: 'one_dark',
    label: 'One Dark Pro',
    isDark: true,
    appBg: '#282c34',
    sidebarBg: '#21252b',
    listBg: '#242830',
    editorBg: '#1e222a',
    cardBg: '#2c313c',
    border: 'rgba(171,178,191,0.13)',
    text: '#abb2bf',
    muted: '#7f848e',
    heading: '#e5c07b',
    accent: '#61afef',
    accentSoft: 'rgba(97,175,239,0.18)',
    codeBg: '#181a1f',
    highlightBg: 'rgba(229,192,123,0.28)',
    highlightText: '#e5c07b',
  },
  {
    id: 'tokyo_night',
    label: 'Tokyo Night',
    isDark: true,
    appBg: '#1a1b26',
    sidebarBg: '#16161e',
    listBg: '#181923',
    editorBg: '#13141c',
    cardBg: '#24283b',
    border: 'rgba(122,162,247,0.16)',
    text: '#c0caf5',
    muted: '#7884a6',
    heading: '#7dcfff',
    accent: '#7aa2f7',
    accentSoft: 'rgba(122,162,247,0.18)',
    codeBg: '#0f1017',
    highlightBg: 'rgba(224,175,104,0.28)',
    highlightText: '#e0af68',
  },
  {
    id: 'gruvbox_dark',
    label: 'Gruvbox Dark',
    isDark: true,
    appBg: '#282828',
    sidebarBg: '#1d2021',
    listBg: '#242424',
    editorBg: '#1b1d1e',
    cardBg: '#32302f',
    border: 'rgba(235,219,178,0.14)',
    text: '#ebdbb2',
    muted: '#a89984',
    heading: '#fabd2f',
    accent: '#fe8019',
    accentSoft: 'rgba(254,128,25,0.20)',
    codeBg: '#141617',
    highlightBg: 'rgba(250,189,47,0.26)',
    highlightText: '#fabd2f',
  },
  {
    id: 'catppuccin_mocha',
    label: 'Catppuccin Mocha',
    isDark: true,
    appBg: '#1e1e2e',
    sidebarBg: '#181825',
    listBg: '#1b1b29',
    editorBg: '#161622',
    cardBg: '#27273a',
    border: 'rgba(203,166,247,0.16)',
    text: '#cdd6f4',
    muted: '#9399b2',
    heading: '#f5c2e7',
    accent: '#cba6f7',
    accentSoft: 'rgba(203,166,247,0.18)',
    codeBg: '#11111b',
    highlightBg: 'rgba(249,226,175,0.26)',
    highlightText: '#f9e2af',
  },
  {
    id: 'solarized_light',
    label: 'Solarized Light',
    isDark: false,
    appBg: '#fdf6e3',
    sidebarBg: '#eee8d5',
    listBg: '#f5efdc',
    editorBg: '#fffcf2',
    cardBg: '#eee8d5',
    border: 'rgba(88,110,117,0.16)',
    text: '#586e75',
    muted: '#839496',
    heading: '#073642',
    accent: '#268bd2',
    accentSoft: 'rgba(38,139,210,0.14)',
    codeBg: '#eee8d5',
    highlightBg: '#fef08a',
    highlightText: '#854d0e',
  },
];

export function resolveNotesTheme(id?: string): NotesThemePreset {
  return NOTES_THEME_PRESETS.find((t) => t.id === id) ?? NOTES_THEME_PRESETS[0];
}

export type BodyFontCategory = 'sans' | 'serif' | 'handwriting' | 'mono';

export interface BodyFontPreset {
  id: string;
  label: string;
  value: string;
  category: BodyFontCategory;
  isHandwriting?: boolean;
}

export const BODY_FONT_CATEGORIES: Array<{ id: 'all' | BodyFontCategory; label: string }> = [
  { id: 'all', label: 'Toutes' },
  { id: 'handwriting', label: 'Manuscrites & Plume' },
  { id: 'sans', label: 'Sans Moderne' },
  { id: 'serif', label: 'Éditorial & Titres' },
  { id: 'mono', label: 'Code & Machine' },
];

export const BODY_FONT_OPTIONS: BodyFontPreset[] = [
  // Sans Moderne
  { id: 'inter', label: 'Inter / Sans Moderne', category: 'sans', value: 'Inter, system-ui, sans-serif' },
  { id: 'segoe_ui', label: 'Segoe UI Système', category: 'sans', value: '"Segoe UI", system-ui, sans-serif' },
  { id: 'space_grotesk', label: 'Space Grotesk (Design)', category: 'sans', value: '"Space Grotesk", "Segoe UI", sans-serif' },
  { id: 'calibri', label: 'Calibri (Bureau clair)', category: 'sans', value: 'Calibri, "Segoe UI", sans-serif' },
  { id: 'candara', label: 'Candara (Doux)', category: 'sans', value: 'Candara, "Trebuchet MS", sans-serif' },
  { id: 'trebuchet', label: 'Trebuchet MS (Moderne)', category: 'sans', value: '"Trebuchet MS", "Segoe UI", sans-serif' },
  { id: 'verdana', label: 'Verdana (Ultra-lisible)', category: 'sans', value: 'Verdana, Geneva, sans-serif' },
  { id: 'century_gothic', label: 'Century Gothic (Géométrique)', category: 'sans', value: '"Century Gothic", Futura, sans-serif' },
  { id: 'impact', label: 'Impact (Titre Affiche)', category: 'sans', value: 'Impact, "Arial Black", sans-serif' },

  // Éditorial / Serif / Classique
  { id: 'georgia', label: 'Georgia Éditorial (Serif)', category: 'serif', value: 'Georgia, Cambria, serif' },
  { id: 'palatino', label: 'Palatino / Classique', category: 'serif', value: '"Palatino Linotype", Georgia, serif' },
  { id: 'times', label: 'Times New Roman (Académique)', category: 'serif', value: '"Times New Roman", Times, serif' },
  { id: 'cambria', label: 'Cambria (Thèse & Maths)', category: 'serif', value: 'Cambria, Georgia, serif' },
  { id: 'garamond', label: 'Garamond (Livre littéraire)', category: 'serif', value: 'Garamond, Baskerville, Georgia, serif' },
  { id: 'book_antiqua', label: 'Book Antiqua (Classique)', category: 'serif', value: '"Book Antiqua", "Palatino Linotype", serif' },
  { id: 'merriweather', label: 'Merriweather (Lecture Presse)', category: 'serif', value: 'Merriweather, Georgia, serif' },
  { id: 'lora', label: 'Lora (Éditorial Moderne)', category: 'serif', value: 'Lora, Georgia, serif' },
  { id: 'playfair', label: 'Playfair Display (Titrage Luxe)', category: 'serif', value: '"Playfair Display", Georgia, serif' },
  { id: 'cinzel', label: 'Cinzel (Capitales Gravées)', category: 'serif', value: 'Cinzel, "Trajan Pro", Georgia, serif' },

  // Code & Machine à écrire
  { id: 'jetbrains', label: 'JetBrains Mono / Code', category: 'mono', value: '"JetBrains Mono", Consolas, monospace' },
  { id: 'fira_code', label: 'Fira Code (Ligatures)', category: 'mono', value: '"Fira Code", Consolas, monospace' },
  { id: 'ibm_plex', label: 'IBM Plex Mono (Tech)', category: 'mono', value: '"IBM Plex Mono", Consolas, monospace' },
  { id: 'cascadia', label: 'Cascadia Code (Terminal)', category: 'mono', value: '"Cascadia Code", Consolas, monospace' },
  { id: 'consolas', label: 'Consolas (Éditeur Pro)', category: 'mono', value: 'Consolas, "Courier New", monospace' },
  { id: 'courier', label: 'Machine à écrire (Courier)', category: 'mono', value: '"Courier New", Consolas, monospace' },

  // Manuscrites, Cahiers & Calligraphie
  { id: 'hand_ink', label: '✍️ Feutre Naturel (Ink Free)', category: 'handwriting', value: '"Ink Free", "Bradley Hand", "Segoe Print", cursive', isHandwriting: true },
  { id: 'hand_bille', label: '✍️ Stylo Bille (Segoe Print)', category: 'handwriting', value: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive', isHandwriting: true },
  { id: 'hand_script', label: '✍️ Manuscrite Fluide (Segoe Script)', category: 'handwriting', value: '"Segoe Script", "Apple Chancery", "Brush Script MT", cursive', isHandwriting: true },
  { id: 'hand_caveat', label: '✍️ Cahier Rapide (Caveat)', category: 'handwriting', value: 'Caveat, "Ink Free", "Segoe Script", cursive', isHandwriting: true },
  { id: 'hand_kalam', label: '✍️ Stylo Cours (Kalam)', category: 'handwriting', value: 'Kalam, "Segoe Print", cursive', isHandwriting: true },
  { id: 'hand_patrick', label: '✍️ Notes Propres (Patrick Hand)', category: 'handwriting', value: '"Patrick Hand", "MV Boli", cursive', isHandwriting: true },
  { id: 'hand_architect', label: '✍️ Plan Architecte (Architects)', category: 'handwriting', value: '"Architects Daughter", "Segoe Print", cursive', isHandwriting: true },
  { id: 'hand_shadows', label: '✍️ Stylo Fin (Shadows Into Light)', category: 'handwriting', value: '"Shadows Into Light", "Ink Free", cursive', isHandwriting: true },
  { id: 'hand_indie', label: '✍️ Écriture Libre (Indie Flower)', category: 'handwriting', value: '"Indie Flower", "Ink Free", cursive', isHandwriting: true },
  { id: 'hand_dancing', label: '✍️ Lettrage Élégant (Dancing Script)', category: 'handwriting', value: '"Dancing Script", "Lucida Handwriting", cursive', isHandwriting: true },
  { id: 'hand_pacifico', label: '✍️ Pinceau Doux (Pacifico)', category: 'handwriting', value: 'Pacifico, "Brush Script MT", cursive', isHandwriting: true },
  { id: 'hand_satisfy', label: '✍️ Signature Fluide (Satisfy)', category: 'handwriting', value: 'Satisfy, "Segoe Script", cursive', isHandwriting: true },
  { id: 'hand_marker', label: '✍️ Gros Marqueur (Permanent Marker)', category: 'handwriting', value: '"Permanent Marker", Impact, cursive', isHandwriting: true },
  { id: 'hand_gabriola', label: '✍️ Calligraphie Plume (Gabriola)', category: 'handwriting', value: 'Gabriola, "Palatino Linotype", cursive', isHandwriting: true },
  { id: 'hand_lucida', label: '✍️ Plume Classique (Lucida)', category: 'handwriting', value: '"Lucida Handwriting", "Apple Chancery", cursive', isHandwriting: true },
  { id: 'hand_corsiva', label: '✍️ Italique Anglaise (Corsiva)', category: 'handwriting', value: '"Monotype Corsiva", "URW Chancery L", "Segoe Script", cursive', isHandwriting: true },
  { id: 'hand_mvboli', label: '✍️ Cahier Scolaire (MV Boli)', category: 'handwriting', value: '"MV Boli", "Ink Free", "Segoe Print", cursive', isHandwriting: true },
  { id: 'hand_brush', label: '✍️ Feutre Épais (Brush Script)', category: 'handwriting', value: '"Brush Script MT", "Segoe Script", cursive', isHandwriting: true },
  { id: 'hand_chalk', label: '✍️ Craie Tableau (Chalkboard)', category: 'handwriting', value: '"Chalkboard SE", "Comic Sans MS", "Segoe Print", cursive', isHandwriting: true },
  { id: 'hand_french', label: '✍️ Anglaise Ancienne (French Script)', category: 'handwriting', value: '"French Script MT", "Edwardian Script ITC", "Monotype Corsiva", cursive', isHandwriting: true },
];

export function findBodyFontPreset(fontIdOrValue?: string): BodyFontPreset | null {
  if (!fontIdOrValue) return null;
  const clean = fontIdOrValue.trim();
  return (
    BODY_FONT_OPTIONS.find((f) => f.id === clean || f.value === clean) ??
    BODY_FONT_OPTIONS.find((f) => f.id.toLowerCase() === clean.toLowerCase()) ??
    null
  );
}

export function resolveBodyFontValue(fontIdOrValue?: string, fallback?: string): string {
  if (!fontIdOrValue) return fallback || BODY_FONT_OPTIONS[0].value;
  const hit = findBodyFontPreset(fontIdOrValue);
  return hit ? hit.value : fontIdOrValue;
}

export function resolveBodyFontCssProps(fontIdOrValue?: string): {
  fontFamily: string;
  letterSpacing?: string;
  fontSize?: string;
  fontWeight?: number;
} {
  const preset = findBodyFontPreset(fontIdOrValue);
  const id = preset?.id ?? fontIdOrValue ?? '';
  const fontFamily = resolveBodyFontValue(fontIdOrValue);

  if (id === 'impact') {
    return { fontFamily, letterSpacing: '0.045em', fontWeight: 400 };
  }
  if (id === 'hand_marker') {
    return { fontFamily, letterSpacing: '0.03em', fontWeight: 400 };
  }
  if (
    ['hand_gabriola', 'hand_french', 'hand_caveat', 'hand_dancing', 'hand_satisfy', 'hand_shadows', 'hand_indie', 'hand_pacifico'].includes(id)
  ) {
    return { fontFamily, fontSize: '1.12em', letterSpacing: '0.015em' };
  }
  if (preset?.isHandwriting) {
    return { fontFamily, letterSpacing: '0.012em' };
  }
  return { fontFamily };
}

export const CODE_FONT_OPTIONS = [
  { label: 'JetBrains Mono / Consolas', value: '"JetBrains Mono", Consolas, monospace' },
  { label: 'Fira Code', value: '"Fira Code", Consolas, monospace' },
  { label: 'IBM Plex Mono', value: '"IBM Plex Mono", Consolas, monospace' },
  { label: 'Cascadia Code', value: '"Cascadia Code", Consolas, monospace' },
  { label: 'Consolas', value: 'Consolas, "Courier New", monospace' },
  { label: 'Courier New', value: '"Courier New", monospace' },
];

export const APP_ICON_OPTIONS = [
  { id: 'feather', label: 'Plume', glyph: '🪶' },
  { id: 'bear', label: 'Ours', glyph: '🐻' },
  { id: 'books', label: 'Wiki', glyph: '📚' },
  { id: 'sparkles', label: 'Studio', glyph: '✨' },
  { id: 'brain', label: 'Cerveau', glyph: '🧠' },
  { id: 'shield', label: 'Coffre', glyph: '🛡️' },
  { id: 'terminal', label: 'Dev', glyph: '💻' },
  { id: 'rocket', label: 'Focus', glyph: '🚀' },
];

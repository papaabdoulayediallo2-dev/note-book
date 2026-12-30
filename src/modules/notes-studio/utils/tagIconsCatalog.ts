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
      ['cross', 'Annulé', '❌'], ['hash', 'Tag Bear', '#'], ['at', 'Filtre @', '@'],
      ['star-gold', 'Étoile', '🌟'], ['sparkles-alt', 'Nouveau', '🆕'], ['bear', 'Ours Bear', '🐻'],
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
  id: 'bear_dark' | 'paper_light' | 'sepia' | 'nord' | 'oled_contrast';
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
    label: 'Bear Graphite (Sombre)',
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
    label: 'Papier Bear (Clair)',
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
];

export function resolveNotesTheme(id?: string): NotesThemePreset {
  return NOTES_THEME_PRESETS.find((t) => t.id === id) ?? NOTES_THEME_PRESETS[0];
}

export const BODY_FONT_OPTIONS = [
  { label: 'Inter / Sans Moderne', value: 'Inter, system-ui, sans-serif' },
  { label: 'Segoe UI Système', value: '"Segoe UI", system-ui, sans-serif' },
  { label: 'Georgia Éditorial (Serif)', value: 'Georgia, Cambria, serif' },
  { label: 'Palatino / Classique', value: '"Palatino Linotype", Georgia, serif' },
  { label: 'JetBrains Mono / Code', value: '"JetBrains Mono", Consolas, monospace' },
];

export const CODE_FONT_OPTIONS = [
  { label: 'JetBrains Mono / Consolas', value: '"JetBrains Mono", Consolas, monospace' },
  { label: 'Cascadia Code', value: '"Cascadia Code", Consolas, monospace' },
  { label: 'Courier New', value: '"Courier New", monospace' },
];

export const APP_ICON_OPTIONS = [
  { id: 'feather', label: 'Plume Bear', glyph: '🪶' },
  { id: 'bear', label: 'Ours', glyph: '🐻' },
  { id: 'books', label: 'Wiki', glyph: '📚' },
  { id: 'sparkles', label: 'Studio', glyph: '✨' },
  { id: 'brain', label: 'Cerveau', glyph: '🧠' },
  { id: 'shield', label: 'Coffre', glyph: '🛡️' },
  { id: 'terminal', label: 'Dev', glyph: '💻' },
  { id: 'rocket', label: 'Focus', glyph: '🚀' },
];

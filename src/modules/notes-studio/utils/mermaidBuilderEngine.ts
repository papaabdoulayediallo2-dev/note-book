export type MermaidDiagramKind =
  | 'flowchart'
  | 'sequence'
  | 'er'
  | 'class'
  | 'state'
  | 'gantt'
  | 'mindmap'
  | 'pie'
  | 'journey'
  | 'timeline'
  | 'quadrant'
  | 'git'
  | 'kanban'
  | 'xychart'
  | 'radar'
  | 'sankey'
  | 'architecture'
  | 'c4'
  | 'block'
  | 'packet'
  | 'requirement'
  | 'treemap'
  | 'venn'
  | 'ishikawa'
  | 'treeview'
  | 'usecase'
  | 'agentflow'
  | 'eventmodeling'
  | 'wardley'
  | 'cynefin'
  | 'railroad';

export type MermaidCategoryId = 'all' | 'flow' | 'arch' | 'data' | 'plan';

export interface MermaidDiagramMeta {
  kind: MermaidDiagramKind;
  category: Exclude<MermaidCategoryId, 'all'>;
  label: string;
  badge: string;
  desc: string;
}

export const MERMAID_CATEGORY_TABS: Array<{ id: MermaidCategoryId; label: string }> = [
  { id: 'all', label: 'Tous' },
  { id: 'flow', label: 'Flux & UML' },
  { id: 'arch', label: 'Cloud, C4 & Réseau' },
  { id: 'data', label: 'Données & Stats' },
  { id: 'plan', label: 'Gestion & Méthodes' },
];

export const MERMAID_DIAGRAM_CATALOG: MermaidDiagramMeta[] = [
  { kind: 'flowchart', category: 'flow', label: 'Organigramme', badge: 'FLOW', desc: 'Étapes, décisions Oui/Non, processus' },
  { kind: 'sequence', category: 'flow', label: 'Séquence / API', badge: 'SEQ', desc: 'Échanges acteurs, client ↔ serveur' },
  { kind: 'er', category: 'arch', label: 'BDD / SQL (ER)', badge: 'SQL', desc: 'Tables, colonnes et cardinalités 1..N' },
  { kind: 'class', category: 'flow', label: 'Classes UML', badge: 'UML', desc: 'Classes, attributs, méthodes & héritage' },
  { kind: 'state', category: 'flow', label: 'Machine à états', badge: 'STATE', desc: 'États, transitions et cycle de vie' },
  { kind: 'usecase', category: 'flow', label: 'Cas d’utilisation', badge: 'UC', desc: 'Acteurs UML, cas d’usage & relations' },
  { kind: 'agentflow', category: 'flow', label: 'Agent / LLM Flow', badge: 'AI', desc: 'Workflow multi-agents IA et outils' },
  { kind: 'architecture', category: 'arch', label: 'Cloud / Infra', badge: 'ARCH', desc: 'Groupes, serveurs, BDD & connexions' },
  { kind: 'c4', category: 'arch', label: 'C4 Architecture', badge: 'C4', desc: 'Contexte, personnes, systèmes & BDD' },
  { kind: 'block', category: 'arch', label: 'Blocs Système', badge: 'BLOC', desc: 'Architecture en colonnes & blocs' },
  { kind: 'packet', category: 'arch', label: 'Trame Réseau', badge: 'TCP', desc: 'En-tête TCP/UDP/IP bit-à-bit' },
  { kind: 'treeview', category: 'arch', label: 'Arborescence', badge: 'TREE', desc: 'Dossiers & fichiers du projet' },
  { kind: 'railroad', category: 'arch', label: 'Grammaire BNF', badge: 'BNF', desc: 'Diagramme syntaxique / compile' },
  { kind: 'eventmodeling', category: 'arch', label: 'Event Modeling', badge: 'EVT', desc: 'Commandes, événements & vues CQRS' },
  { kind: 'xychart', category: 'data', label: 'Graphique XY', badge: 'XY', desc: 'Barres + courbes sur axes X/Y' },
  { kind: 'radar', category: 'data', label: 'Radar / Araignée', badge: 'RADAR', desc: 'Comparaison multi-axes & compétences' },
  { kind: 'sankey', category: 'data', label: 'Flux Sankey', badge: 'SANKEY', desc: 'Flux pondérés source → cible' },
  { kind: 'pie', category: 'data', label: 'Camembert', badge: 'PIE', desc: 'Répartition en pourcentages' },
  { kind: 'treemap', category: 'data', label: 'Treemap', badge: 'MAP2', desc: 'Surface hiérarchique proportionnelle' },
  { kind: 'venn', category: 'data', label: 'Ensembles Venn', badge: 'VENN', desc: 'Cercles & intersections d’ensembles' },
  { kind: 'gantt', category: 'plan', label: 'Planning Gantt', badge: 'GANTT', desc: 'Phases, dates, durées et jalons' },
  { kind: 'kanban', category: 'plan', label: 'Tableau Kanban', badge: 'BOARD', desc: 'Colonnes À faire / En cours / Fait' },
  { kind: 'mindmap', category: 'plan', label: 'Carte mentale', badge: 'MAP', desc: 'Idées hiérarchiques & arborescence' },
  { kind: 'timeline', category: 'plan', label: 'Chronologie', badge: 'TIME', desc: 'Frise temporelle d’événements' },
  { kind: 'quadrant', category: 'plan', label: '4 Quadrants', badge: 'MATRICE', desc: 'Matrice décisionnelle X / Y' },
  { kind: 'journey', category: 'plan', label: 'Parcours UX', badge: 'UX', desc: 'Étapes utilisateur & satisfaction 1–5' },
  { kind: 'ishikawa', category: 'plan', label: 'Ishikawa (Causes)', badge: '5M', desc: 'Diagramme en arête de poisson' },
  { kind: 'requirement', category: 'plan', label: 'Exigences SysML', badge: 'REQ', desc: 'Spécifications, risques & vérifications' },
  { kind: 'wardley', category: 'plan', label: 'Wardley Map', badge: 'STRAT', desc: 'Chaîne de valeur & évolution' },
  { kind: 'cynefin', category: 'plan', label: 'Matrice Cynefin', badge: 'CYN', desc: 'Décision Simple/Compliqué/Complexe' },
  { kind: 'git', category: 'flow', label: 'Graphe Git', badge: 'GIT', desc: 'Branches, commits, merges & tags' },
];

export type FlowNodeShape = 'rect' | 'round' | 'pill' | 'diamond' | 'circle' | 'db' | 'hex' | 'io';
export interface FlowNodeItem { id: string; label: string; shape: FlowNodeShape; }
export type FlowEdgeArrow = '-->' | '---' | '-.->' | '==>';
export interface FlowEdgeItem { from: string; to: string; arrow: FlowEdgeArrow; label: string; }
export type SeqArrow = '->>' | '-->>' | '->' | '-->' | '-x';
export interface SeqParticipantItem { id: string; label: string; isActor?: boolean; }
export interface SeqMessageItem { from: string; to: string; arrow: SeqArrow; text: string; }
export interface ErEntityItem { name: string; columns: string; }
export type ErCardinality = '||--o{' | '||--preserve' | '||--||' | '||--|{' | '}o--o{';
export interface ErRelationItem { left: string; right: string; card: '||--o{' | '||--|{' | '||--||' | '}o--o{'; label: string; }
export interface ClassItem { name: string; stereotype: string; members: string; }
export interface ClassRelationItem { from: string; to: string; kind: '--|>' | '..|>' | '*--' | 'o--' | '-->' | '..>'; label: string; }
export interface StateTransitionItem { from: string; to: string; label: string; }
export interface GanttTaskItem { section: string; label: string; id: string; startOrDep: string; duration: string; status: '' | 'active' | 'done' | 'crit'; }
export interface MindmapNodeItem { level: 1 | 2 | 3; text: string; }
export interface PieSliceItem { label: string; value: number; }
export interface JourneyStepItem { section: string; task: string; actor: string; score: 1 | 2 | 3 | 4 | 5; }
export interface TimelineEntryItem { period: string; events: string; }
export interface QuadrantPointItem { label: string; x: number; y: number; }
export interface GitOpItem { op: 'commit' | 'branch' | 'checkout' | 'merge'; value: string; }

export interface KanbanColumnItem { id: string; title: string; cards: string; }
export interface XySeriesRow { label: string; bar: number; line: number; }
export interface RadarCurveItem { name: string; values: string; }
export interface SankeyLinkItem { source: string; target: string; value: number; }
export interface ArchGroupItem { id: string; icon: 'cloud' | 'server' | 'database' | 'disk' | 'internet'; label: string; }
export interface ArchServiceItem { id: string; icon: 'cloud' | 'server' | 'database' | 'disk' | 'internet'; label: string; groupId: string; }
export interface ArchEdgeItem { from: string; fromSide: 'L' | 'R' | 'T' | 'B'; to: string; toSide: 'L' | 'R' | 'T' | 'B'; }
export interface C4ElementItem { kind: 'Person' | 'Person_Ext' | 'System' | 'SystemDb' | 'System_Ext' | 'Container' | 'ContainerDb'; id: string; label: string; desc: string; }
export interface C4RelItem { from: string; to: string; label: string; }
export interface BlockItem { id: string; label: string; span: number; }
export interface BlockEdgeItem { from: string; to: string; }
export interface PacketFieldItem { bits: string; label: string; }
export interface RequirementItem { id: string; name: string; text: string; risk: 'low' | 'medium' | 'high'; method: 'analysis' | 'demonstration' | 'inspection' | 'test'; elementName: string; elementType: string; relation: 'satisfies' | 'verifies' | 'refines' | 'traces' | 'derives'; }
export interface TreemapItem { section: string; label: string; value: number; }
export interface VennItem { kind: 'set' | 'union'; ids: string; label: string; }
export interface IshikawaBranchItem { category: string; causes: string; }
export interface TreeViewNodeItem { level: 1 | 2 | 3; name: string; }
export interface UsecaseLinkItem { actor: string; usecase: string; kind: '-->' | 'include' | 'extend'; targetUsecase: string; }
export interface EventModelItem { step: string; kind: 'cmd' | 'evt' | 'rmo'; id: string; label: string; }
export interface WardleyCompItem { name: string; visibility: number; evolution: number; linksTo: string; }
export interface CynefinItem { domain: 'clear' | 'complicated' | 'complex' | 'chaotic' | 'disorder'; label: string; }
export interface RailroadRuleItem { name: string; expr: string; }

export interface MermaidBuilderState {
  kind: MermaidDiagramKind;
  flowDir: 'TD' | 'LR' | 'BT' | 'RL';
  flowNodes: FlowNodeItem[];
  flowEdges: FlowEdgeItem[];
  seqParticipants: SeqParticipantItem[];
  seqMessages: SeqMessageItem[];
  erEntities: ErEntityItem[];
  erRelations: ErRelationItem[];
  classes: ClassItem[];
  classRelations: ClassRelationItem[];
  stateTransitions: StateTransitionItem[];
  ganttTitle: string;
  ganttTasks: GanttTaskItem[];
  mindmapRoot: string;
  mindmapNodes: MindmapNodeItem[];
  pieTitle: string;
  pieShowData: boolean;
  pieSlices: PieSliceItem[];
  journeyTitle: string;
  journeySteps: JourneyStepItem[];
  timelineTitle: string;
  timelineEntries: TimelineEntryItem[];
  quadrantTitle: string;
  quadrantXLeft: string;
  quadrantXRight: string;
  quadrantYBottom: string;
  quadrantYTop: string;
  quadrantQ1: string;
  quadrantQ2: string;
  quadrantQ3: string;
  quadrantQ4: string;
  quadrantPoints: QuadrantPointItem[];
  gitOps: GitOpItem[];
  kanbanColumns: KanbanColumnItem[];
  xyTitle: string;
  xyYAxisLabel: string;
  xyYMin: number;
  xyYMax: number;
  xyRows: XySeriesRow[];
  radarTitle: string;
  radarAxes: string;
  radarCurves: RadarCurveItem[];
  sankeyLinks: SankeyLinkItem[];
  archGroups: ArchGroupItem[];
  archServices: ArchServiceItem[];
  archEdges: ArchEdgeItem[];
  c4Title: string;
  c4Elements: C4ElementItem[];
  c4Rels: C4RelItem[];
  blockColumns: number;
  blocks: BlockItem[];
  blockEdges: BlockEdgeItem[];
  packetTitle: string;
  packetFields: PacketFieldItem[];
  requirements: RequirementItem[];
  treemapRoot: string;
  treemapItems: TreemapItem[];
  vennTitle: string;
  vennItems: VennItem[];
  ishikawaEffect: string;
  ishikawaBranches: IshikawaBranchItem[];
  treeviewItems: TreeViewNodeItem[];
  usecaseLinks: UsecaseLinkItem[];
  agentflowNodes: FlowNodeItem[];
  agentflowEdges: FlowEdgeItem[];
  eventModelItems: EventModelItem[];
  wardleyTitle: string;
  wardleyComponents: WardleyCompItem[];
  cynefinItems: CynefinItem[];
  railroadRules: RailroadRuleItem[];
}

export function createDefaultMermaidBuilderState(
  kind: MermaidDiagramKind = 'flowchart',
): MermaidBuilderState {
  return {
    kind,
    flowDir: 'TD',
    flowNodes: [
      { id: 'A', label: 'Début', shape: 'pill' },
      { id: 'B', label: 'Condition valide ?', shape: 'diamond' },
      { id: 'C', label: 'Traitement OK', shape: 'rect' },
      { id: 'D', label: 'Gestion erreur', shape: 'round' },
      { id: 'E', label: 'Terminé', shape: 'pill' },
    ],
    flowEdges: [
      { from: 'A', to: 'B', arrow: '-->', label: '' },
      { from: 'B', to: 'C', arrow: '-->', label: 'Oui' },
      { from: 'B', to: 'D', arrow: '-.->', label: 'Non' },
      { from: 'C', to: 'E', arrow: '-->', label: '' },
      { from: 'D', to: 'E', arrow: '-->', label: '' },
    ],
    seqParticipants: [
      { id: 'U', label: 'Utilisateur', isActor: true },
      { id: 'API', label: 'API Serveur', isActor: false },
      { id: 'DB', label: 'Oracle DB', isActor: false },
    ],
    seqMessages: [
      { from: 'U', to: 'API', arrow: '->>', text: 'Requête POST /data' },
      { from: 'API', to: 'DB', arrow: '->>', text: 'SELECT * FROM items' },
      { from: 'DB', to: 'API', arrow: '-->>', text: 'Curseur / Lignes' },
      { from: 'API', to: 'U', arrow: '-->>', text: '200 OK' },
    ],
    erEntities: [
      { name: 'CLIENT', columns: 'int id PK\nstring nom\nstring email' },
      { name: 'COMMANDE', columns: 'int id PK\nint client_id FK\ndate date_cmd' },
    ],
    erRelations: [{ left: 'CLIENT', right: 'COMMANDE', card: '||--o{', label: 'passe' }],
    classes: [
      { name: 'Compte', stereotype: '', members: '+id: int\n#solde: float\n+crediter(m): void' },
      { name: 'CompteEpargne', stereotype: '', members: '+taux: float\n+calculerInteret(): float' },
    ],
    classRelations: [{ from: 'Compte', to: 'CompteEpargne', kind: '--|>', label: 'hérite' }],
    stateTransitions: [
      { from: '[*]', to: 'Brouillon', label: 'Créer' },
      { from: 'Brouillon', to: 'Validation', label: 'Soumettre' },
      { from: 'Validation', to: 'Publié', label: 'Approuver' },
      { from: 'Validation', to: 'Brouillon', label: 'Corriger' },
      { from: 'Publié', to: '[*]', label: '' },
    ],
    ganttTitle: 'Planning Projet',
    ganttTasks: [
      { section: 'Analyse', label: 'Cahier des charges', id: 't1', startOrDep: '2027-01-05', duration: '4d', status: 'done' },
      { section: 'Développement', label: 'Architecture Core', id: 't2', startOrDep: 'after t1', duration: '7d', status: 'active' },
      { section: 'Tests', label: 'Validation finale', id: 't3', startOrDep: 'after t2', duration: '3d', status: 'crit' },
    ],
    mindmapRoot: 'Sujet Principal',
    mindmapNodes: [
      { level: 1, text: 'Notions Clés' },
      { level: 2, text: 'Définitions' },
      { level: 2, text: 'Formules' },
      { level: 1, text: 'Applications' },
      { level: 2, text: 'Cas pratiques' },
    ],
    pieTitle: 'Répartition',
    pieShowData: true,
    pieSlices: [
      { label: 'Cours', value: 45 },
      { label: 'Exercices', value: 35 },
      { label: 'Révisions', value: 20 },
    ],
    journeyTitle: 'Parcours Utilisateur',
    journeySteps: [
      { section: 'Découverte', task: 'Ouvrir l’application', actor: 'Étudiant', score: 5 },
      { section: 'Prise de note', task: 'Créer un schéma visuel', actor: 'Étudiant', score: 5 },
      { section: 'Révision', task: 'Exporter en PDF', actor: 'Étudiant', score: 4 },
    ],
    timelineTitle: 'Frise Chronologique',
    timelineEntries: [
      { period: 'Phase 1', events: 'Cadrage & maquette' },
      { period: 'Phase 2', events: 'Développement & tests' },
      { period: 'Phase 3', events: 'Mise en production' },
    ],
    quadrantTitle: 'Matrice Impact / Effort',
    quadrantXLeft: 'Effort faible',
    quadrantXRight: 'Effort élevé',
    quadrantYBottom: 'Impact faible',
    quadrantYTop: 'Impact fort',
    quadrantQ1: 'Grands projets',
    quadrantQ2: 'Gains rapides',
    quadrantQ3: 'À éviter',
    quadrantQ4: 'Corvées',
    quadrantPoints: [
      { label: 'Raccourcis clavier', x: 0.25, y: 0.85 },
      { label: 'Export PDF', x: 0.65, y: 0.78 },
      { label: 'Thème custom', x: 0.35, y: 0.42 },
    ],
    gitOps: [
      { op: 'commit', value: 'init' },
      { op: 'branch', value: 'feature' },
      { op: 'checkout', value: 'feature' },
      { op: 'commit', value: 'feat: ui' },
      { op: 'checkout', value: 'main' },
      { op: 'merge', value: 'feature' },
    ],
    kanbanColumns: [
      { id: 'todo', title: 'À faire', cards: 'Schéma SQL Oracle\nAPI Python FastAPI' },
      { id: 'doing', title: 'En cours', cards: 'Éditeur CodeMirror' },
      { id: 'done', title: 'Terminé', cards: 'Cahier des charges' },
    ],
    xyTitle: 'Courbe & Barres mensuelles',
    xyYAxisLabel: 'Volume',
    xyYMin: 0,
    xyYMax: 120,
    xyRows: [
      { label: 'Jan', bar: 45, line: 38 },
      { label: 'Fév', bar: 68, line: 60 },
      { label: 'Mar', bar: 92, line: 84 },
      { label: 'Avr', bar: 108, line: 98 },
    ],
    radarTitle: 'Profil de compétences',
    radarAxes: 'Algo, Oracle SQL, Python, Systèmes, Sécurité',
    radarCurves: [
      { name: 'Actuel', values: '4, 5, 4, 3, 4' },
      { name: 'Objectif', values: '5, 5, 5, 4, 5' },
    ],
    sankeyLinks: [
      { source: 'Budget IT', target: 'Backend Python', value: 45 },
      { source: 'Budget IT', target: 'Oracle Cloud', value: 35 },
      { source: 'Budget IT', target: 'Tests & QA', value: 20 },
      { source: 'Backend Python', target: 'API Client', value: 45 },
    ],
    archGroups: [
      { id: 'api', icon: 'cloud', label: 'Cluster Cloud' },
    ],
    archServices: [
      { id: 'web', icon: 'server', label: 'API Python', groupId: 'api' },
      { id: 'db', icon: 'database', label: 'Oracle DB', groupId: 'api' },
      { id: 'cache', icon: 'disk', label: 'Cache Redis', groupId: 'api' },
    ],
    archEdges: [
      { from: 'web', fromSide: 'R', to: 'db', toSide: 'L' },
      { from: 'web', fromSide: 'B', to: 'cache', toSide: 'T' },
    ],
    c4Title: 'Architecture C4 Système',
    c4Elements: [
      { kind: 'Person', id: 'user', label: 'Étudiant', desc: 'Rédige cours & requêtes' },
      { kind: 'System', id: 'app', label: 'Note-Book', desc: 'Studio Markdown & Code' },
      { kind: 'SystemDb', id: 'db', label: 'Coffre Local', desc: 'Chiffrement AES-256-GCM' },
    ],
    c4Rels: [
      { from: 'user', to: 'app', label: 'Utilise' },
      { from: 'app', to: 'db', label: 'Lit / Écrit' },
    ],
    blockColumns: 3,
    blocks: [
      { id: 'in', label: 'Entrée SQL/Py', span: 1 },
      { id: 'proc', label: 'Moteur CodeMirror', span: 1 },
      { id: 'out', label: 'Rendu & Export', span: 1 },
    ],
    blockEdges: [
      { from: 'in', to: 'proc' },
      { from: 'proc', to: 'out' },
    ],
    packetTitle: 'En-tête TCP (32 bits)',
    packetFields: [
      { bits: '0-15', label: 'Port Source' },
      { bits: '16-31', label: 'Port Destination' },
      { bits: '32-63', label: 'Numéro de séquence' },
      { bits: '64-95', label: 'Acquittement ACK' },
      { bits: '96-99', label: 'Offset' },
      { bits: '100-111', label: 'Drapeaux SYN/ACK/FIN' },
      { bits: '112-127', label: 'Fenêtre' },
    ],
    requirements: [
      {
        id: 'REQ-01',
        name: 'ChiffrementCoffret',
        text: 'Toutes les notes sensibles doivent être chiffrées AES-256',
        risk: 'high',
        method: 'test',
        elementName: 'CryptoVaultModule',
        elementType: 'Rust Crate',
        relation: 'satisfies',
      },
      {
        id: 'REQ-02',
        name: 'ColorationCode',
        text: 'Support Oracle SQL et Python avec auto-complétion',
        risk: 'medium',
        method: 'demonstration',
        elementName: 'CodeMirrorEngine',
        elementType: 'TS Module',
        relation: 'verifies',
      },
    ],
    treemapRoot: 'Architecture App',
    treemapItems: [
      { section: 'Frontend', label: 'Éditeur & Rendu', value: 45 },
      { section: 'Frontend', label: 'Maths & Graphiques', value: 25 },
      { section: 'Backend Rust', label: 'Crypto & Coffre', value: 30 },
    ],
    vennTitle: 'Compétences Data & SQL',
    vennItems: [
      { kind: 'set', ids: 'A', label: 'Oracle SQL' },
      { kind: 'set', ids: 'B', label: 'Python' },
      { kind: 'union', ids: 'A,B', label: 'Data Engineering' },
    ],
    ishikawaEffect: 'Requête lente',
    ishikawaBranches: [
      { category: 'Base SQL', causes: 'Index manquant\nJointure cartésienne\nStats obsolètes' },
      { category: 'Application', causes: 'Requêtes N+1\nPas de pagination' },
      { category: 'Réseau / Matériel', causes: 'Latence disque\nPool saturé' },
    ],
    treeviewItems: [
      { level: 1, name: 'projet/' },
      { level: 2, name: 'src/' },
      { level: 3, name: 'main.py' },
      { level: 3, name: 'schema.sql' },
      { level: 2, name: 'tests/' },
      { level: 3, name: 'test_app.py' },
    ],
    usecaseLinks: [
      { actor: 'Etudiant', usecase: 'Éditer bloc Python', kind: '-->', targetUsecase: '' },
      { actor: 'DBA', usecase: 'Analyser requête Oracle', kind: '-->', targetUsecase: '' },
      { actor: 'DBA', usecase: 'Analyser requête Oracle', kind: 'include', targetUsecase: 'Vérifier index' },
    ],
    agentflowNodes: [
      { id: 'U', label: 'Requête Utilisateur', shape: 'pill' },
      { id: 'PLAN', label: 'Agent Planificateur', shape: 'rect' },
      { id: 'SQL', label: 'Outil Oracle / Python', shape: 'db' },
      { id: 'OUT', label: 'Réponse Validée', shape: 'pill' },
    ],
    agentflowEdges: [
      { from: 'U', to: 'PLAN', arrow: '-->', label: 'Prompt' },
      { from: 'PLAN', to: 'SQL', arrow: '-->', label: 'Exécute' },
      { from: 'SQL', to: 'OUT', arrow: '-->', label: 'Résultat' },
    ],
    eventModelItems: [
      { step: '01', kind: 'cmd', id: 'CreerNote', label: 'Créer une note' },
      { step: '02', kind: 'evt', id: 'NoteCreee', label: 'Note enregistrée' },
      { step: '03', kind: 'rmo', id: 'VueListe', label: 'Index mis à jour' },
    ],
    wardleyTitle: 'Évolution Plateforme',
    wardleyComponents: [
      { name: 'Note Étudiant', visibility: 0.92, evolution: 0.30, linksTo: 'Moteur CodeMirror' },
      { name: 'Moteur CodeMirror', visibility: 0.65, evolution: 0.68, linksTo: 'Stockage Local' },
      { name: 'Stockage Local', visibility: 0.28, evolution: 0.88, linksTo: '' },
    ],
    cynefinItems: [
      { domain: 'clear', label: 'Procédures standard' },
      { domain: 'complicated', label: 'Audit SQL Oracle' },
      { domain: 'complex', label: 'Architecture distribuée' },
      { domain: 'chaotic', label: 'Incident production' },
    ],
    railroadRules: [
      { name: 'Query', expr: 'sequence(terminal("SELECT"), nonterminal("Cols"), terminal("FROM"), nonterminal("Table"))' },
      { name: 'Cols', expr: 'choice(terminal("*"), nonterminal("IdentList"))' },
    ],
  };
}

function sanitizeId(raw: string, fallback = 'N1'): string {
  const clean = raw.trim().replace(/[^A-Za-z0-9_]/g, '_');
  if (!clean) return fallback;
  return /^[0-9]/.test(clean) ? `_${clean}` : clean;
}

function escapeQuote(raw: string): string {
  return raw.replace(/"/g, "'").replace(/[\r\n]+/g, ' ').trim();
}

function formatFlowNode(n: FlowNodeItem, idx: number): string {
  const id = sanitizeId(n.id, `N${idx + 1}`);
  const lbl = `"${escapeQuote(n.label) || id}"`;
  switch (n.shape) {
    case 'round': return `${id}(${lbl})`;
    case 'pill': return `${id}([${lbl}])`;
    case 'diamond': return `${id}{${lbl}}`;
    case 'circle': return `${id}((${lbl}))`;
    case 'db': return `${id}[(${lbl})]`;
    case 'hex': return `${id}{{${lbl}}}`;
    case 'io': return `${id}[/${lbl}/]`;
    case 'rect':
    default: return `${id}[${lbl}]`;
  }
}

export function generateMermaidCodeFromState(state: MermaidBuilderState): string {
  switch (state.kind) {
    case 'flowchart': {
      const lines: string[] = [`flowchart ${state.flowDir}`];
      state.flowNodes.forEach((n, idx) => {
        const id = sanitizeId(n.id, `N${idx + 1}`);
        lines.push(`  ${formatFlowNode({ ...n, id }, idx)}`);
      });
      state.flowEdges.forEach((e) => {
        const from = sanitizeId(e.from, 'A');
        const to = sanitizeId(e.to, 'B');
        if (!from || !to) return;
        const lbl = escapeQuote(e.label);
        lines.push(lbl ? `  ${from} ${e.arrow}|"${lbl}"| ${to}` : `  ${from} ${e.arrow} ${to}`);
      });
      return lines.join('\n');
    }

    case 'sequence': {
      const lines: string[] = ['sequenceDiagram'];
      for (const p of state.seqParticipants) {
        const id = sanitizeId(p.id, 'P1');
        const lbl = escapeQuote(p.label) || id;
        const decl = p.isActor ? 'actor' : 'participant';
        lines.push(`  ${decl} ${id} as ${lbl}`);
      }
      for (const m of state.seqMessages) {
        const from = sanitizeId(m.from, 'U');
        const to = sanitizeId(m.to, 'API');
        const txt = escapeQuote(m.text) || 'Message';
        lines.push(`  ${from}${m.arrow}${to}: ${txt}`);
      }
      return lines.join('\n');
    }

    case 'er': {
      const lines: string[] = ['erDiagram'];
      for (const ent of state.erEntities) {
        const name = sanitizeId(ent.name, 'TABLE').toUpperCase();
        const cols = ent.columns.split(/\r?\n|,/).map((c) => c.trim()).filter(Boolean);
        lines.push(`  ${name} {`);
        for (const col of cols) lines.push(`    ${col}`);
        lines.push('  }');
      }
      for (const r of state.erRelations) {
        const left = sanitizeId(r.left, 'A').toUpperCase();
        const right = sanitizeId(r.right, 'B').toUpperCase();
        const lbl = escapeQuote(r.label) || 'relie';
        lines.push(`  ${left} ${r.card} ${right} : "${lbl}"`);
      }
      return lines.join('\n');
    }

    case 'class': {
      const lines: string[] = ['classDiagram'];
      for (const cls of state.classes) {
        const name = sanitizeId(cls.name, 'Classe');
        lines.push(`  class ${name} {`);
        if (cls.stereotype.trim()) lines.push(`    ${cls.stereotype.trim()}`);
        for (const m of cls.members.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)) {
          lines.push(`    ${m}`);
        }
        lines.push('  }');
      }
      for (const r of state.classRelations) {
        const from = sanitizeId(r.from, 'A');
        const to = sanitizeId(r.to, 'B');
        const lbl = escapeQuote(r.label);
        lines.push(lbl ? `  ${from} ${r.kind} ${to} : ${lbl}` : `  ${from} ${r.kind} ${to}`);
      }
      return lines.join('\n');
    }

    case 'state': {
      const lines: string[] = ['stateDiagram-v2'];
      for (const t of state.stateTransitions) {
        const from = t.from.trim() === '[*]' ? '[*]' : sanitizeId(t.from, 'Etat1');
        const to = t.to.trim() === '[*]' ? '[*]' : sanitizeId(t.to, 'Etat2');
        const lbl = escapeQuote(t.label);
        lines.push(lbl ? `  ${from} --> ${to} : ${lbl}` : `  ${from} --> ${to}`);
      }
      return lines.join('\n');
    }

    case 'gantt': {
      const lines: string[] = [
        'gantt',
        `  title ${escapeQuote(state.ganttTitle) || 'Planning'}`,
        '  dateFormat  YYYY-MM-DD',
      ];
      let lastSection = '';
      state.ganttTasks.forEach((t, idx) => {
        const sec = escapeQuote(t.section) || 'Général';
        if (sec !== lastSection) {
          lines.push(`  section ${sec}`);
          lastSection = sec;
        }
        const id = sanitizeId(t.id, `t${idx + 1}`);
        const status = t.status ? `${t.status}, ` : '';
        const start = t.startOrDep.trim() || '2027-01-01';
        const dur = t.duration.trim() || '3d';
        lines.push(`  ${escapeQuote(t.label) || `Tâche ${idx + 1}`} :${status}${id}, ${start}, ${dur}`);
      });
      return lines.join('\n');
    }

    case 'mindmap': {
      const lines: string[] = ['mindmap', `  root((${escapeQuote(state.mindmapRoot) || 'Sujet'}))`];
      for (const node of state.mindmapNodes) {
        lines.push(`${'  '.repeat(node.level + 1)}${escapeQuote(node.text) || 'Idée'}`);
      }
      return lines.join('\n');
    }

    case 'pie': {
      const lines: string[] = [
        `pie${state.pieShowData ? ' showData' : ''}`,
        `  title ${escapeQuote(state.pieTitle) || 'Répartition'}`,
      ];
      for (const sl of state.pieSlices) {
        const val = Number.isFinite(sl.value) && sl.value > 0 ? sl.value : 1;
        lines.push(`  "${escapeQuote(sl.label) || 'Part'}" : ${val}`);
      }
      return lines.join('\n');
    }

    case 'journey': {
      const lines: string[] = ['journey', `  title ${escapeQuote(state.journeyTitle) || 'Parcours'}`];
      let lastSec = '';
      for (const st of state.journeySteps) {
        const sec = escapeQuote(st.section) || 'Étape';
        if (sec !== lastSec) {
          lines.push(`  section ${sec}`);
          lastSec = sec;
        }
        lines.push(`    ${escapeQuote(st.task) || 'Action'}: ${st.score}: ${escapeQuote(st.actor) || 'Utilisateur'}`);
      }
      return lines.join('\n');
    }

    case 'timeline': {
      const lines: string[] = ['timeline', `  title ${escapeQuote(state.timelineTitle) || 'Chronologie'}`];
      for (const ent of state.timelineEntries) {
        const period = escapeQuote(ent.period) || 'Étape';
        const evts = ent.events.split(/\r?\n|;/).map((x) => escapeQuote(x)).filter(Boolean);
        lines.push(`  ${period} : ${evts.length > 0 ? evts.join(' : ') : 'Événement'}`);
      }
      return lines.join('\n');
    }

    case 'quadrant': {
      const clamp01 = (v: number) => Math.max(0.05, Math.min(0.95, Number.isFinite(v) ? v : 0.5));
      const lines: string[] = [
        'quadrantChart',
        `  title ${escapeQuote(state.quadrantTitle) || 'Matrice'}`,
        `  x-axis ${escapeQuote(state.quadrantXLeft) || 'Faible'} --> ${escapeQuote(state.quadrantXRight) || 'Fort'}`,
        `  y-axis ${escapeQuote(state.quadrantYBottom) || 'Faible'} --> ${escapeQuote(state.quadrantYTop) || 'Fort'}`,
        `  quadrant-1 ${escapeQuote(state.quadrantQ1) || 'Q1'}`,
        `  quadrant-2 ${escapeQuote(state.quadrantQ2) || 'Q2'}`,
        `  quadrant-3 ${escapeQuote(state.quadrantQ3) || 'Q3'}`,
        `  quadrant-4 ${escapeQuote(state.quadrantQ4) || 'Q4'}`,
      ];
      for (const pt of state.quadrantPoints) {
        lines.push(`  ${escapeQuote(pt.label) || 'Point'}: [${clamp01(pt.x).toFixed(2)}, ${clamp01(pt.y).toFixed(2)}]`);
      }
      return lines.join('\n');
    }

    case 'git': {
      const lines: string[] = ['gitGraph'];
      for (const g of state.gitOps) {
        const val = escapeQuote(g.value);
        if (g.op === 'commit') lines.push(val ? `  commit id: "${val}"` : '  commit');
        else if (g.op === 'branch') lines.push(`  branch ${sanitizeId(val, 'dev')}`);
        else if (g.op === 'checkout') lines.push(`  checkout ${val === 'main' ? 'main' : sanitizeId(val, 'main')}`);
        else if (g.op === 'merge') lines.push(`  merge ${sanitizeId(val, 'dev')}`);
      }
      return lines.join('\n');
    }

    case 'kanban': {
      const lines: string[] = ['kanban'];
      state.kanbanColumns.forEach((col, cIdx) => {
        const cid = sanitizeId(col.id, `col${cIdx + 1}`);
        lines.push(`  ${cid}[${escapeQuote(col.title) || 'Colonne'}]`);
        const cards = col.cards.split(/\r?\n/).map((c) => c.trim()).filter(Boolean);
        cards.forEach((card, tIdx) => {
          lines.push(`    ${cid}_${tIdx + 1}[${escapeQuote(card)}]`);
        });
      });
      return lines.join('\n');
    }

    case 'xychart': {
      const labels = state.xyRows.map((r) => `"${escapeQuote(r.label) || 'X'}"`);
      const bars = state.xyRows.map((r) => (Number.isFinite(r.bar) ? r.bar : 0));
      const lineVals = state.xyRows.map((r) => (Number.isFinite(r.line) ? r.line : 0));
      return [
        'xychart-beta',
        `  title "${escapeQuote(state.xyTitle) || 'Graphique XY'}"`,
        `  x-axis [${labels.join(', ')}]`,
        `  y-axis "${escapeQuote(state.xyYAxisLabel) || 'Valeur'}" ${state.xyYMin} --> ${Math.max(state.xyYMin + 1, state.xyYMax)}`,
        `  bar [${bars.join(', ')}]`,
        `  line [${lineVals.join(', ')}]`,
      ].join('\n');
    }

    case 'radar': {
      const rawAxes = state.radarAxes.split(',').map((a) => escapeQuote(a)).filter(Boolean);
      const axesList = (rawAxes.length >= 3 ? rawAxes : ['Axe 1', 'Axe 2', 'Axe 3'])
        .map((lbl, idx) => `a${idx + 1}["${lbl}"]`)
        .join(', ');
      const lines: string[] = [
        'radar-beta',
        `  title ${escapeQuote(state.radarTitle) || 'Radar'}`,
        `  axis ${axesList}`,
      ];
      state.radarCurves.forEach((cv, idx) => {
        const nums = cv.values
          .split(',')
          .map((n) => Number(n.trim()))
          .filter((n) => Number.isFinite(n));
        while (nums.length < (rawAxes.length >= 3 ? rawAxes.length : 3)) nums.push(1);
        lines.push(`  curve c${idx + 1}["${escapeQuote(cv.name) || `Série ${idx + 1}`}"]{${nums.join(', ')}}`);
      });
      return lines.join('\n');
    }

    case 'sankey': {
      const lines: string[] = ['sankey-beta', ''];
      for (const lk of state.sankeyLinks) {
        const src = escapeQuote(lk.source).replace(/,/g, ' ') || 'Source';
        const dst = escapeQuote(lk.target).replace(/,/g, ' ') || 'Cible';
        const val = Number.isFinite(lk.value) && lk.value > 0 ? lk.value : 1;
        lines.push(`${src},${dst},${val}`);
      }
      return lines.join('\n');
    }

    case 'architecture': {
      const lines: string[] = ['architecture-beta'];
      const grpIds = new Set<string>();
      for (const g of state.archGroups) {
        const gid = sanitizeId(g.id, 'grp');
        grpIds.add(gid);
        lines.push(`  group ${gid}(${g.icon})[${escapeQuote(g.label) || gid}]`);
      }
      for (const s of state.archServices) {
        const sid = sanitizeId(s.id, 'svc');
        const gid = s.groupId.trim() && grpIds.has(sanitizeId(s.groupId, '')) ? ` in ${sanitizeId(s.groupId, '')}` : '';
        lines.push(`  service ${sid}(${s.icon})[${escapeQuote(s.label) || sid}]${gid}`);
      }
      for (const e of state.archEdges) {
        const f = sanitizeId(e.from, 's1');
        const t = sanitizeId(e.to, 's2');
        lines.push(`  ${f}:${e.fromSide} --> ${e.toSide}:${t}`);
      }
      return lines.join('\n');
    }

    case 'c4': {
      const lines: string[] = ['C4Context', `  title ${escapeQuote(state.c4Title) || 'Architecture C4'}`];
      for (const el of state.c4Elements) {
        const id = sanitizeId(el.id, 'elem');
        lines.push(`  ${el.kind}(${id}, "${escapeQuote(el.label) || id}", "${escapeQuote(el.desc)}")`);
      }
      for (const r of state.c4Rels) {
        lines.push(`  Rel(${sanitizeId(r.from, 'a')}, ${sanitizeId(r.to, 'b')}, "${escapeQuote(r.label) || 'appelle'}")`);
      }
      return lines.join('\n');
    }

    case 'block': {
      const cols = Math.max(1, Math.min(8, Math.round(state.blockColumns || 3)));
      const lines: string[] = ['block-beta', `  columns ${cols}`];
      const rowTokens = state.blocks.map((b, idx) => {
        const id = sanitizeId(b.id, `b${idx + 1}`);
        const span = b.span > 1 ? `:${Math.min(cols, b.span)}` : '';
        return `${id}["${escapeQuote(b.label) || id}"]${span}`;
      });
      if (rowTokens.length > 0) lines.push(`  ${rowTokens.join(' ')}`);
      for (const e of state.blockEdges) {
        lines.push(`  ${sanitizeId(e.from, 'a')} --> ${sanitizeId(e.to, 'b')}`);
      }
      return lines.join('\n');
    }

    case 'packet': {
      const lines: string[] = ['packet-beta'];
      if (state.packetTitle.trim()) lines.push(`  title "${escapeQuote(state.packetTitle)}"`);
      for (const f of state.packetFields) {
        const bits = f.bits.trim() || '+8';
        lines.push(`  ${bits}: "${escapeQuote(f.label) || 'Champ'}"`);
      }
      return lines.join('\n');
    }

    case 'requirement': {
      const lines: string[] = ['requirementDiagram'];
      state.requirements.forEach((req, idx) => {
        const rName = sanitizeId(req.name, `Req${idx + 1}`);
        const eName = sanitizeId(req.elementName, `Elem${idx + 1}`);
        const reqText = (escapeQuote(req.text) || 'Exigence').replace(/-/g, ' ');
        lines.push(`  requirement ${rName} {`);
        lines.push(`    id: ${sanitizeId(req.id, String(idx + 1))}`);
        lines.push(`    text: ${reqText}`);
        lines.push(`    risk: ${req.risk}`);
        lines.push(`    verifymethod: ${req.method}`);
        lines.push('  }');
        lines.push(`  element ${eName} {`);
        lines.push(`    type: ${(escapeQuote(req.elementType) || 'Module').replace(/-/g, ' ')}`);
        lines.push('  }');
        lines.push(`  ${eName} - ${req.relation} -> ${rName}`);
      });
      return lines.join('\n');
    }

    case 'treemap': {
      const lines: string[] = ['treemap-beta', `  "${escapeQuote(state.treemapRoot) || 'Projet'}"`];
      const bySection = new Map<string, TreemapItem[]>();
      for (const it of state.treemapItems) {
        const sec = escapeQuote(it.section) || 'Groupe';
        const list = bySection.get(sec) ?? [];
        list.push(it);
        bySection.set(sec, list);
      }
      for (const [sec, items] of bySection.entries()) {
        lines.push(`    "${sec}"`);
        for (const it of items) {
          const val = Number.isFinite(it.value) && it.value > 0 ? it.value : 1;
          lines.push(`      "${escapeQuote(it.label) || 'Élément'}": ${val}`);
        }
      }
      return lines.join('\n');
    }

    case 'venn': {
      const lines: string[] = ['venn-beta'];
      if (state.vennTitle.trim()) lines.push(`  title ${escapeQuote(state.vennTitle)}`);
      for (const it of state.vennItems) {
        const lbl = escapeQuote(it.label) || 'Ensemble';
        if (it.kind === 'set') {
          lines.push(`  set ${sanitizeId(it.ids, 'A')}["${lbl}"]`);
        } else {
          const parts = it.ids.split(',').map((s) => sanitizeId(s, 'A')).filter(Boolean);
          const pair = parts.length >= 2 ? parts.slice(0, 3).join(',') : 'A,B';
          lines.push(`  union ${pair}["${lbl}"]`);
        }
      }
      return lines.join('\n');
    }

    case 'ishikawa': {
      const lines: string[] = [
        'ishikawa-beta',
        `  ${escapeQuote(state.ishikawaEffect) || 'Effet principal'}`,
      ];
      for (const b of state.ishikawaBranches) {
        lines.push(`    ${escapeQuote(b.category) || 'Catégorie'}`);
        const causes = b.causes.split(/\r?\n|,/).map((c) => escapeQuote(c)).filter(Boolean);
        for (const c of causes) lines.push(`      ${c}`);
      }
      return lines.join('\n');
    }

    case 'treeview': {
      const lines: string[] = ['treeView-beta'];
      for (const item of state.treeviewItems) {
        lines.push(`${'  '.repeat(item.level)}"${escapeQuote(item.name) || 'element'}"`);
      }
      return lines.join('\n');
    }

    case 'usecase': {
      const lines: string[] = ['usecase'];
      const actors = Array.from(new Set(state.usecaseLinks.map((u) => escapeQuote(u.actor)).filter(Boolean)));
      for (const act of actors) {
        lines.push(`  actor "${act}"`);
      }
      for (const lk of state.usecaseLinks) {
        const act = escapeQuote(lk.actor) || 'Acteur';
        const uc = escapeQuote(lk.usecase) || 'Cas d usage';
        if (lk.kind === '-->') {
          lines.push(`  "${act}" --> "${uc}"`);
        } else {
          const target = escapeQuote(lk.targetUsecase) || 'Sous-cas';
          lines.push(`  "${uc}" ..> : ${lk.kind} "${target}"`);
        }
      }
      return lines.join('\n');
    }

    case 'agentflow': {
      const lines: string[] = [`agentflow ${state.flowDir}`];
      state.agentflowNodes.forEach((n, idx) => {
        const id = sanitizeId(n.id, `A${idx + 1}`);
        lines.push(`  ${formatFlowNode({ ...n, id }, idx)}`);
      });
      state.agentflowEdges.forEach((e) => {
        const from = sanitizeId(e.from, 'A1');
        const to = sanitizeId(e.to, 'A2');
        const lbl = escapeQuote(e.label);
        lines.push(lbl ? `  ${from} ${e.arrow}|"${lbl}"| ${to}` : `  ${from} ${e.arrow} ${to}`);
      });
      return lines.join('\n');
    }

    case 'eventmodeling': {
      const lines: string[] = ['eventmodeling'];
      state.eventModelItems.forEach((item, idx) => {
        const step = item.step.trim() || String(idx + 1).padStart(2, '0');
        const id = sanitizeId(item.id, `Item${idx + 1}`);
        lines.push(`  tf ${step} ${item.kind} ${id} "${escapeQuote(item.label) || id}"`);
      });
      return lines.join('\n');
    }

    case 'wardley': {
      const clamp = (v: number) => Math.max(0.05, Math.min(0.95, Number.isFinite(v) ? v : 0.5));
      const fmtWardleyName = (raw: string) => {
        const cleaned = escapeQuote(raw).replace(/[\[\]]/g, '') || 'Composant';
        return /^[A-Za-z0-9 _&()]+$/.test(cleaned) ? cleaned : `"${cleaned}"`;
      };
      const lines: string[] = [
        'wardley-beta',
        `  title ${fmtWardleyName(state.wardleyTitle || 'Wardley Map')}`,
      ];
      for (const c of state.wardleyComponents) {
        const name = fmtWardleyName(c.name);
        lines.push(`  component ${name} [${clamp(c.visibility).toFixed(2)}, ${clamp(c.evolution).toFixed(2)}]`);
      }
      for (const c of state.wardleyComponents) {
        if (c.linksTo.trim()) {
          const from = fmtWardleyName(c.name);
          const to = fmtWardleyName(c.linksTo);
          if (from && to) lines.push(`  ${from} -> ${to}`);
        }
      }
      return lines.join('\n');
    }

    case 'cynefin': {
      const lines: string[] = ['cynefin'];
      for (const c of state.cynefinItems) {
        lines.push(`  ${c.domain} "${escapeQuote(c.label) || 'Situation'}"`);
      }
      return lines.join('\n');
    }

    case 'railroad': {
      const lines: string[] = ['railroad'];
      for (const r of state.railroadRules) {
        const name = sanitizeId(r.name, 'Regle');
        const expr = r.expr.trim().replace(/;+$/, '') || 'terminal("x")';
        lines.push(`  ${name} = ${expr};`);
      }
      return lines.join('\n');
    }
  }
}

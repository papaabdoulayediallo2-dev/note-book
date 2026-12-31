export type SystemDesignCategory =
  | 'git_github'
  | 'docker_k8s'
  | 'network'
  | 'backend'
  | 'api'
  | 'frontend'
  | 'security'
  | 'devops';

export type ScenarioLang = 'fr' | 'en';

export interface ScenarioTranslationOverlay {
  title: string;
  subtitle: string;
  steps?: Array<{
    badge: string;
    caption: string;
    calloutText?: string;
    readoutLabel?: string;
    readoutValue?: string;
  }>;
  leftName?: string;
  leftSubtitle?: string;
  leftVerdictTitle?: string;
  leftVerdictSub?: string;
  rightName?: string;
  rightSubtitle?: string;
  rightVerdictTitle?: string;
  rightVerdictSub?: string;
  bottomTakeaway?: string;
  outroTakeaways: string[];
}

export type ArchColorToken = 'amber' | 'cyan' | 'rose' | 'violet' | 'blue' | 'lime' | 'slate' | 'red';

export type ArchIconId =
  | 'cart'
  | 'user'
  | 'card'
  | 'proxy_hex'
  | 'control'
  | 'server'
  | 'database'
  | 'cache'
  | 'queue'
  | 'laptop'
  | 'monitor'
  | 'mobile'
  | 'browser'
  | 'gateway'
  | 'lb'
  | 'cdn'
  | 'dns'
  | 'shield'
  | 'lock'
  | 'cloud'
  | 'worker'
  | 'code'
  | 'webhook';

export interface StoryboardStackPill {
  text: string;
  tone: ArchColorToken;
  dashed?: boolean;
  fromStep?: number;
  untilStep?: number;
}

export interface StoryboardNodeAlert {
  kind: 'x' | 'check' | 'lock' | 'warn' | 'tag';
  text?: string;
  tone?: ArchColorToken;
  pos?: 'tr' | 'br';
  fromStep?: number;
  untilStep?: number;
}

export interface StoryboardNode {
  id: string;
  label: string;
  sublabel?: string;
  icon: ArchIconId;
  /** Normalized 0..100 coordinates inside the main architecture stage. */
  x: number;
  y: number;
  color: ArchColorToken;
  shape?: 'box' | 'hex' | 'pill';
  techBadge?: string;
  techBadgeUntilStep?: number;
  fromStep?: number;
  untilStep?: number;
  stackPills?: StoryboardStackPill[];
  alerts?: StoryboardNodeAlert[];
}

export interface StoryboardGroup {
  id: string;
  label?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: ArchColorToken;
  fromStep?: number;
  untilStep?: number;
}

export interface StoryboardEdgeBadge {
  icon: 'lock' | 'x' | 'bolt' | 'shield' | 'warn' | 'text';
  text?: string;
  tone?: ArchColorToken;
  fromStep?: number;
  untilStep?: number;
}

export interface StoryboardEdge {
  id: string;
  from: string;
  to: string;
  route?: 'orthogonal' | 'straight';
  dashed?: boolean;
  fromStep?: number;
  untilStep?: number;
  midBadge?: StoryboardEdgeBadge;
}

export interface StoryboardPacket {
  edgeId: string;
  reverse?: boolean;
  label?: string;
  color?: ArchColorToken;
  /** If defined (0.25..0.85), packet drops mid-flight with a red X flash! */
  dropAt?: number;
  delayRatio?: number;
  count?: number;
}

export type StoryboardBottomViz =
  | {
      kind: 'trace_bars';
      rows: Array<{ label: string; start: number; width: number; color: ArchColorToken }>;
    }
  | {
      kind: 'compare_bars';
      rows: Array<{ label: string; pct: number; hatched?: boolean; color: ArchColorToken; valueText?: string }>;
    }
  | {
      kind: 'mini_handshake';
      leftLabel: string;
      rightLabel: string;
      centerIcon: 'lock' | 'bolt' | 'check' | 'x';
      centerTone: ArchColorToken;
    }
  | {
      kind: 'slot_strip';
      label: string;
      items: Array<{ text: string; tone: ArchColorToken }>;
    };

export interface StoryboardStep {
  badge: string;
  caption: string;
  highlightNodeIds?: string[];
  packets?: StoryboardPacket[];
  callout?: { text: string; x: number; y: number; tone: ArchColorToken };
  bottomViz?: StoryboardBottomViz;
  soundCue?: 'step' | 'send' | 'lock' | 'error' | 'retry' | 'success';
}

export interface StoryboardScenario {
  id: string;
  kind: 'storyboard';
  category: SystemDesignCategory;
  title: string;
  subtitle: string;
  accentHex?: string;
  tags: string[];
  defaultDurationSec: number;
  nodes: StoryboardNode[];
  groups?: StoryboardGroup[];
  edges: StoryboardEdge[];
  steps: StoryboardStep[];
  outroTakeaways: string[];
  en?: ScenarioTranslationOverlay;
  fr?: ScenarioTranslationOverlay;
}

export interface DuelPacketEvent {
  slot: number;
  label: string;
  /** Start time in normalized 0..1 animation progress */
  sendAt: number;
  /** Downward travel duration in normalized 0..1 */
  travelDur: number;
  drop?: boolean;
  /** Optional retransmission time if dropped */
  retryAt?: number;
  /** Optional ACK pill flying back up after arrival */
  ackLabel?: string;
  ackDur?: number;
}

export interface DuelHandshake {
  label: string;
  startAt: number;
  endAt: number;
  messages: Array<{ text: string; dir: 'down' | 'up'; tone: ArchColorToken }>;
}

export interface DuelLaneConfig {
  name: string;
  subtitle: string;
  color: ArchColorToken;
  senderIcon: ArchIconId;
  senderLabel: string;
  receiverIcon: ArchIconId;
  receiverLabel: string;
  slotCount: number;
  activeWindow: [number, number];
  handshake?: DuelHandshake;
  packets: DuelPacketEvent[];
  verdictTitle: string;
  verdictSub: string;
  verdictTone: ArchColorToken;
}

export interface DuelScenario {
  id: string;
  kind: 'duel';
  category: SystemDesignCategory;
  title: string;
  subtitle: string;
  accentHex?: string;
  tags: string[];
  defaultDurationSec: number;
  left: DuelLaneConfig;
  right: DuelLaneConfig;
  bottomTakeaway: string;
  outroTakeaways: string[];
  en?: ScenarioTranslationOverlay;
  fr?: ScenarioTranslationOverlay;
}

export type AnatomyMachineId =
  | 'mech_token_bucket'
  | 'mech_circuit_breaker'
  | 'mech_cache_lock'
  | 'mech_load_balancer'
  | 'mech_tcp_udp_rig'
  | 'mech_db_sharding'
  | 'mech_tls_vault'
  | 'mech_kafka_conveyor';

export interface AnatomyMachineStep {
  badge: string;
  caption: string;
  readoutLabel?: string;
  readoutValue?: string;
  soundCue?: 'step' | 'send' | 'lock' | 'error' | 'retry' | 'success';
}

export interface AnatomyMachineScenario {
  id: string;
  kind: 'anatomy_machine';
  machineId: AnatomyMachineId;
  category: SystemDesignCategory;
  title: string;
  subtitle: string;
  accentHex?: string;
  tags: string[];
  defaultDurationSec: number;
  steps: AnatomyMachineStep[];
  outroTakeaways: string[];
  en?: ScenarioTranslationOverlay;
  fr?: ScenarioTranslationOverlay;
}

export type SystemDesignScenario = StoryboardScenario | DuelScenario | AnatomyMachineScenario;

export const ARCH_COLOR_HEX: Record<ArchColorToken, { main: string; soft: string; bg: string; border: string }> = {
  amber: { main: '#f59e0b', soft: '#fcd34d', bg: 'rgba(245,158,11,0.16)', border: '#f59e0b' },
  cyan: { main: '#22d3ee', soft: '#67e8f9', bg: 'rgba(34,211,238,0.14)', border: '#22d3ee' },
  rose: { main: '#fb7185', soft: '#fda4af', bg: 'rgba(251,113,133,0.15)', border: '#f43f5e' },
  violet: { main: '#8b5cf6', soft: '#c4b5fd', bg: 'rgba(139,92,246,0.18)', border: '#8b5cf6' },
  blue: { main: '#3b82f6', soft: '#93c5fd', bg: 'rgba(59,130,246,0.16)', border: '#3b82f6' },
  lime: { main: '#a3e635', soft: '#d9f99d', bg: 'rgba(163,230,53,0.16)', border: '#84cc16' },
  slate: { main: '#94a3b8', soft: '#cbd5e1', bg: 'rgba(148,163,184,0.14)', border: '#64748b' },
  red: { main: '#e5484d', soft: '#ff8a8a', bg: 'rgba(229,72,77,0.18)', border: '#e5484d' },
};

export const CATEGORY_LABELS: Record<SystemDesignCategory, string> = {
  git_github: 'Git & GitHub',
  docker_k8s: 'Docker & K8s',
  network: 'Réseau & Protocoles',
  backend: 'Backend & Distribué',
  api: 'API & Data',
  frontend: 'Frontend & Web',
  security: 'Sécurité & Auth',
  devops: 'DevOps & Cloud',
};

const VALID_COLORS = new Set<ArchColorToken>(['amber', 'cyan', 'rose', 'violet', 'blue', 'lime', 'slate', 'red']);
const VALID_ICONS = new Set<ArchIconId>([
  'cart', 'user', 'card', 'proxy_hex', 'control', 'server', 'database', 'cache', 'queue',
  'laptop', 'monitor', 'mobile', 'browser', 'gateway', 'lb', 'cdn', 'dns', 'shield', 'lock',
  'cloud', 'worker', 'code', 'webhook',
]);
const VALID_CATEGORIES = new Set<SystemDesignCategory>([
  'git_github', 'docker_k8s', 'network', 'backend', 'api', 'frontend', 'security', 'devops',
]);

export function applyScenarioOverlay<T extends SystemDesignScenario>(
  sc: T,
  overlay: ScenarioTranslationOverlay | undefined,
): T {
  if (!overlay) return sc;
  if (sc.kind === 'storyboard') {
    const nextSteps = sc.steps.map((st, idx) => {
      const ov = overlay.steps?.[idx];
      if (!ov) return st;
      return {
        ...st,
        badge: ov.badge || st.badge,
        caption: ov.caption || st.caption,
        callout:
          st.callout && ov.calloutText
            ? { ...st.callout, text: ov.calloutText }
            : st.callout,
      };
    });
    return {
      ...sc,
      title: overlay.title || sc.title,
      subtitle: overlay.subtitle || sc.subtitle,
      steps: nextSteps,
      outroTakeaways: overlay.outroTakeaways?.length ? overlay.outroTakeaways : sc.outroTakeaways,
    } as T;
  }
  if (sc.kind === 'anatomy_machine') {
    const nextSteps = sc.steps.map((st, idx) => {
      const ov = overlay.steps?.[idx];
      if (!ov) return st;
      return {
        ...st,
        badge: ov.badge || st.badge,
        caption: ov.caption || st.caption,
        readoutLabel: ov.readoutLabel || st.readoutLabel,
        readoutValue: ov.readoutValue || st.readoutValue,
      };
    });
    return {
      ...sc,
      title: overlay.title || sc.title,
      subtitle: overlay.subtitle || sc.subtitle,
      steps: nextSteps,
      outroTakeaways: overlay.outroTakeaways?.length ? overlay.outroTakeaways : sc.outroTakeaways,
    } as T;
  }
  return {
    ...sc,
    title: overlay.title || sc.title,
    subtitle: overlay.subtitle || sc.subtitle,
    left: {
      ...sc.left,
      name: overlay.leftName || sc.left.name,
      subtitle: overlay.leftSubtitle || sc.left.subtitle,
      verdictTitle: overlay.leftVerdictTitle || sc.left.verdictTitle,
      verdictSub: overlay.leftVerdictSub || sc.left.verdictSub,
    },
    right: {
      ...sc.right,
      name: overlay.rightName || sc.right.name,
      subtitle: overlay.rightSubtitle || sc.right.subtitle,
      verdictTitle: overlay.rightVerdictTitle || sc.right.verdictTitle,
      verdictSub: overlay.rightVerdictSub || sc.right.verdictSub,
    },
    bottomTakeaway: overlay.bottomTakeaway || sc.bottomTakeaway,
    outroTakeaways: overlay.outroTakeaways?.length ? overlay.outroTakeaways : sc.outroTakeaways,
  } as T;
}

function safeColor(v: unknown, fallback: ArchColorToken): ArchColorToken {
  return typeof v === 'string' && VALID_COLORS.has(v as ArchColorToken) ? (v as ArchColorToken) : fallback;
}

function safeIcon(v: unknown, fallback: ArchIconId): ArchIconId {
  return typeof v === 'string' && VALID_ICONS.has(v as ArchIconId) ? (v as ArchIconId) : fallback;
}

function safeCategory(v: unknown): SystemDesignCategory {
  return typeof v === 'string' && VALID_CATEGORIES.has(v as SystemDesignCategory)
    ? (v as SystemDesignCategory)
    : 'backend';
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.max(min, Math.min(max, n));
}

export function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstArr = trimmed.indexOf('[');
  const firstObj = trimmed.indexOf('{');
  const start =
    firstArr >= 0 && (firstObj < 0 || firstArr < firstObj)
      ? firstArr
      : firstObj;
  if (start > 0) {
    const endChar = trimmed[start] === '[' ? ']' : '}';
    const end = trimmed.lastIndexOf(endChar);
    if (end > start) return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

export function validateAndNormalizeScenario(
  input: unknown,
): { ok: true; scenario: SystemDesignScenario } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Objet JSON de scénario manquant ou invalide.' };
  }
  const obj = input as Record<string, unknown>;
  const kind =
    obj.kind === 'duel'
      ? 'duel'
      : obj.kind === 'storyboard'
      ? 'storyboard'
      : obj.kind === 'anatomy_machine'
      ? 'anatomy_machine'
      : null;
  if (!kind) {
    return { ok: false, error: 'Champ "kind" requis : utilisez "storyboard", "duel" ou "anatomy_machine".' };
  }

  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : 'Architecture Studio';
  const subtitle = typeof obj.subtitle === 'string' && obj.subtitle.trim() ? obj.subtitle.trim() : 'System Design';
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
      : `custom_${Date.now().toString(36)}`;
  const category = safeCategory(obj.category);
  const tags = Array.isArray(obj.tags)
    ? obj.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 6)
    : [category];
  const defaultDurationSec = clampNum(obj.defaultDurationSec, 8, 90, kind === 'duel' ? 18 : 24);
  const accentHex = typeof obj.accentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(obj.accentHex) ? obj.accentHex : undefined;
  const outroTakeaways = Array.isArray(obj.outroTakeaways)
    ? obj.outroTakeaways.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 4)
    : [
        `Architecture : ${title}`,
        `Domaine : ${CATEGORY_LABELS[category]}`,
        'Bénéfice : Résilience, scalabilité & observabilité maîtrisées',
      ];

  if (kind === 'storyboard') {
    const rawNodes = Array.isArray(obj.nodes) ? obj.nodes : [];
    if (rawNodes.length === 0) {
      return { ok: false, error: 'Un scénario "storyboard" doit contenir au moins 1 nœud dans "nodes".' };
    }
    const rawNodesForShape = rawNodes.slice(0, 16).map((rn, idx) => {
      const r = (rn && typeof rn === 'object' ? rn : {}) as Record<string, unknown>;
      return {
        raw: r,
        x: clampNum(r.x, 8, 92, 20 + (idx % 3) * 30),
        y: clampNum(r.y, 8, 92, 24 + Math.floor(idx / 3) * 28),
      };
    });

    const nodes: StoryboardNode[] = rawNodesForShape.map(({ raw: r, x, y }, idx) => {
      const hasRowNeighbor = rawNodesForShape.some(
        (other, j) => j !== idx && Math.abs(other.y - y) < 12 && Math.abs(other.x - x) < 60,
      );
      const rawShape = r.shape === 'hex' || r.shape === 'pill' ? r.shape : 'box';
      // Wide 'pill' shapes (Control Plane headers) only fit safely when horizontally centered without side-by-side neighbors
      const shape = rawShape === 'pill' && (x < 35 || x > 65 || hasRowNeighbor) ? 'box' : rawShape;
      return {
        id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `n${idx + 1}`,
        label: typeof r.label === 'string' && r.label.trim() ? r.label.trim() : `Node ${idx + 1}`,
        sublabel: typeof r.sublabel === 'string' ? r.sublabel.trim() : undefined,
        icon: safeIcon(r.icon, 'server'),
        x,
        y,
        color: safeColor(r.color, 'blue'),
        shape,
        techBadge: typeof r.techBadge === 'string' ? r.techBadge.slice(0, 10) : undefined,
        techBadgeUntilStep: typeof r.techBadgeUntilStep === 'number' ? r.techBadgeUntilStep : undefined,
        fromStep: typeof r.fromStep === 'number' ? r.fromStep : undefined,
        untilStep: typeof r.untilStep === 'number' ? r.untilStep : undefined,
        stackPills: Array.isArray(r.stackPills)
          ? r.stackPills.slice(0, 4).map((p) => {
              const pr = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
              return {
                text: typeof pr.text === 'string' ? pr.text.slice(0, 16) : 'tag',
                tone: safeColor(pr.tone, 'violet'),
                dashed: Boolean(pr.dashed),
                fromStep: typeof pr.fromStep === 'number' ? pr.fromStep : undefined,
                untilStep: typeof pr.untilStep === 'number' ? pr.untilStep : undefined,
              };
            })
          : undefined,
        alerts: Array.isArray(r.alerts)
          ? r.alerts.slice(0, 3).map((a) => {
              const ar = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>;
              const k = ar.kind;
              return {
                kind: k === 'x' || k === 'check' || k === 'lock' || k === 'warn' || k === 'tag' ? k : 'check',
                text: typeof ar.text === 'string' ? ar.text.slice(0, 10) : undefined,
                tone: ar.tone ? safeColor(ar.tone, 'lime') : undefined,
                pos: ar.pos === 'br' ? 'br' : 'tr',
                fromStep: typeof ar.fromStep === 'number' ? ar.fromStep : undefined,
                untilStep: typeof ar.untilStep === 'number' ? ar.untilStep : undefined,
              };
            })
          : undefined,
      };
    });

    const nodeIds = new Set(nodes.map((n) => n.id));
    const rawEdges = Array.isArray(obj.edges) ? obj.edges : [];
    const edges: StoryboardEdge[] = rawEdges
      .slice(0, 24)
      .map((re, idx) => {
        const r = (re && typeof re === 'object' ? re : {}) as Record<string, unknown>;
        const from = typeof r.from === 'string' ? r.from : '';
        const to = typeof r.to === 'string' ? r.to : '';
        if (!nodeIds.has(from) || !nodeIds.has(to)) return null;
        const mb = r.midBadge && typeof r.midBadge === 'object' ? (r.midBadge as Record<string, unknown>) : null;
        const mbIcon = mb?.icon;
        const validMbIcon =
          mbIcon === 'lock' || mbIcon === 'x' || mbIcon === 'bolt' || mbIcon === 'shield' || mbIcon === 'warn' || mbIcon === 'text'
            ? mbIcon
            : null;
        return {
          id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `e${idx + 1}`,
          from,
          to,
          route: r.route === 'straight' ? 'straight' : 'orthogonal',
          dashed: Boolean(r.dashed),
          fromStep: typeof r.fromStep === 'number' ? r.fromStep : undefined,
          untilStep: typeof r.untilStep === 'number' ? r.untilStep : undefined,
          midBadge:
            mb && validMbIcon
              ? {
                  icon: validMbIcon,
                  text: typeof mb.text === 'string' ? mb.text.slice(0, 12) : undefined,
                  tone: safeColor(mb.tone, 'lime'),
                  fromStep: typeof mb.fromStep === 'number' ? mb.fromStep : undefined,
                  untilStep: typeof mb.untilStep === 'number' ? mb.untilStep : undefined,
                }
              : undefined,
        } as StoryboardEdge;
      })
      .filter((e): e is StoryboardEdge => e !== null);

    const groups: StoryboardGroup[] | undefined = Array.isArray(obj.groups)
      ? obj.groups.slice(0, 10).map((rg, idx) => {
          const r = (rg && typeof rg === 'object' ? rg : {}) as Record<string, unknown>;
          return {
            id: typeof r.id === 'string' ? r.id : `g${idx + 1}`,
            label: typeof r.label === 'string' ? r.label : undefined,
            x: clampNum(r.x, 2, 90, 10),
            y: clampNum(r.y, 2, 90, 10),
            w: clampNum(r.w, 10, 96, 30),
            h: clampNum(r.h, 10, 96, 30),
            color: r.color ? safeColor(r.color, 'slate') : undefined,
            fromStep: typeof r.fromStep === 'number' ? r.fromStep : undefined,
            untilStep: typeof r.untilStep === 'number' ? r.untilStep : undefined,
          };
        })
      : undefined;

    const rawSteps = Array.isArray(obj.steps) ? obj.steps : [];
    if (rawSteps.length === 0) {
      return { ok: false, error: 'Un scénario "storyboard" doit contenir au moins 1 étape dans "steps".' };
    }
    const edgeMap = new Map(edges.map((e) => [e.id, e]));
    const steps: StoryboardStep[] = rawSteps.slice(0, 15).map((rs, idx) => {
      const r = (rs && typeof rs === 'object' ? rs : {}) as Record<string, unknown>;
      const sc = r.soundCue;
      const resolvedCue =
        sc === 'step' || sc === 'send' || sc === 'lock' || sc === 'error' || sc === 'retry' || sc === 'success'
          ? sc
          : 'send';
      const isErrorStep = resolvedCue === 'error' || resolvedCue === 'retry';

      const packets: StoryboardPacket[] | undefined = Array.isArray(r.packets)
        ? r.packets
            .slice(0, 12)
            .map((rp) => {
              const p = (rp && typeof rp === 'object' ? rp : {}) as Record<string, unknown>;
              if (typeof p.edgeId !== 'string' || !edgeMap.has(p.edgeId)) return null;
              const pLabel = typeof p.label === 'string' ? p.label.slice(0, 16) : undefined;
              const pColor = p.color ? safeColor(p.color, 'amber') : undefined;
              const looksLikeError =
                pColor === 'red' ||
                Boolean(
                  pLabel &&
                    /\b(err|error|fail|drop|block|401|403|404|429|500|502|503|504|timeout|reject|deny|attack|ko|no net)\b/i.test(
                      pLabel,
                    ),
                );
              // Guard against AI models accidentally putting "dropAt" on normal successful packets (which would draw a red X!)
              const safeDropAt =
                typeof p.dropAt === 'number' && (isErrorStep || looksLikeError)
                  ? clampNum(p.dropAt, 0.2, 0.88, 0.55)
                  : undefined;
              return {
                edgeId: p.edgeId,
                reverse: Boolean(p.reverse),
                label: pLabel,
                color: pColor,
                dropAt: safeDropAt,
                delayRatio: typeof p.delayRatio === 'number' ? clampNum(p.delayRatio, 0, 0.7, 0) : undefined,
                count: typeof p.count === 'number' ? clampNum(Math.round(p.count), 1, 4, 1) : undefined,
              } as StoryboardPacket;
            })
            .filter((p): p is StoryboardPacket => p !== null)
        : undefined;

      // Auto-derive highlighted nodes from active packets if the AI omitted highlightNodeIds
      const explicitHi = Array.isArray(r.highlightNodeIds)
        ? r.highlightNodeIds.filter((x): x is string => typeof x === 'string' && nodeIds.has(x))
        : [];
      const inferredHi =
        explicitHi.length > 0
          ? explicitHi
          : packets && packets.length > 0
          ? Array.from(
              new Set(
                packets.flatMap((pkt) => {
                  const e = edgeMap.get(pkt.edgeId);
                  return e ? [e.from, e.to] : [];
                }),
              ),
            )
          : undefined;

      const co = r.callout && typeof r.callout === 'object' ? (r.callout as Record<string, unknown>) : null;
      return {
        badge: typeof r.badge === 'string' && r.badge.trim() ? r.badge.trim().slice(0, 24) : `ÉTAPE ${idx + 1}`,
        caption: typeof r.caption === 'string' ? r.caption.trim() : '',
        highlightNodeIds: inferredHi,
        packets,
        callout:
          co && typeof co.text === 'string'
            ? {
                text: co.text.slice(0, 22),
                x: clampNum(co.x, 10, 90, 50),
                y: clampNum(co.y, 10, 90, 50),
                tone: safeColor(co.tone, 'red'),
              }
            : undefined,
        bottomViz: r.bottomViz && typeof r.bottomViz === 'object' ? (r.bottomViz as StoryboardBottomViz) : undefined,
        soundCue: resolvedCue,
      };
    });

    return {
      ok: true,
      scenario: {
        id,
        kind: 'storyboard',
        category,
        title,
        subtitle,
        accentHex,
        tags,
        defaultDurationSec,
        nodes,
        groups,
        edges,
        steps,
        outroTakeaways,
      },
    };
  }

  if (kind === 'anatomy_machine') {
    const validMachines = new Set<AnatomyMachineId>([
      'mech_token_bucket',
      'mech_circuit_breaker',
      'mech_cache_lock',
      'mech_load_balancer',
      'mech_tcp_udp_rig',
      'mech_db_sharding',
      'mech_tls_vault',
      'mech_kafka_conveyor',
    ]);
    const machineId: AnatomyMachineId =
      typeof obj.machineId === 'string' && validMachines.has(obj.machineId as AnatomyMachineId)
        ? (obj.machineId as AnatomyMachineId)
        : 'mech_token_bucket';
    const rawSteps = Array.isArray(obj.steps) ? obj.steps : [];
    if (rawSteps.length === 0) {
      return { ok: false, error: 'Une machine 3D "anatomy_machine" doit contenir au moins 1 étape dans "steps".' };
    }
    const steps: AnatomyMachineStep[] = rawSteps.slice(0, 12).map((rs, idx) => {
      const r = (rs && typeof rs === 'object' ? rs : {}) as Record<string, unknown>;
      const sc = r.soundCue;
      const resolvedCue =
        sc === 'step' || sc === 'send' || sc === 'lock' || sc === 'error' || sc === 'retry' || sc === 'success'
          ? sc
          : 'send';
      return {
        badge: typeof r.badge === 'string' && r.badge.trim() ? r.badge.trim().slice(0, 26) : `ÉTAPE ${idx + 1}`,
        caption: typeof r.caption === 'string' ? r.caption.trim() : '',
        readoutLabel: typeof r.readoutLabel === 'string' ? r.readoutLabel.trim().slice(0, 24) : undefined,
        readoutValue: typeof r.readoutValue === 'string' ? r.readoutValue.trim().slice(0, 24) : undefined,
        soundCue: resolvedCue,
      };
    });
    return {
      ok: true,
      scenario: {
        id,
        kind: 'anatomy_machine',
        machineId,
        category,
        title,
        subtitle,
        accentHex,
        tags,
        defaultDurationSec,
        steps,
        outroTakeaways,
      },
    };
  }

  // Normalize Duel Scenario
  const normalizeLane = (raw: unknown, defName: string, defColor: ArchColorToken, defWin: [number, number]): DuelLaneConfig => {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const slotCount = clampNum(Math.round(Number(r.slotCount) || 6), 3, 10, 6);
    const aw = Array.isArray(r.activeWindow) && r.activeWindow.length === 2
      ? ([clampNum(r.activeWindow[0], 0, 1, defWin[0]), clampNum(r.activeWindow[1], 0, 1, defWin[1])] as [number, number])
      : defWin;
    const rawPkts = Array.isArray(r.packets) ? r.packets : [];
    const packets: DuelPacketEvent[] = rawPkts.slice(0, 24).map((rp, idx) => {
      const p = (rp && typeof rp === 'object' ? rp : {}) as Record<string, unknown>;
      return {
        slot: clampNum(Math.round(Number(p.slot ?? idx)), 0, slotCount - 1, idx % slotCount),
        label: typeof p.label === 'string' && p.label.trim() ? p.label.trim().slice(0, 10) : String(idx + 1),
        sendAt: clampNum(p.sendAt, 0, 0.94, aw[0] + (idx / Math.max(1, rawPkts.length)) * (aw[1] - aw[0]) * 0.75),
        travelDur: clampNum(p.travelDur, 0.03, 0.3, 0.09),
        drop: Boolean(p.drop),
        retryAt: typeof p.retryAt === 'number' ? clampNum(p.retryAt, 0.05, 0.96, 0.5) : undefined,
        ackLabel: typeof p.ackLabel === 'string' ? p.ackLabel.slice(0, 12) : undefined,
        ackDur: typeof p.ackDur === 'number' ? clampNum(p.ackDur, 0.02, 0.25, 0.05) : undefined,
      };
    });

    const hs = r.handshake && typeof r.handshake === 'object' ? (r.handshake as Record<string, unknown>) : null;
    const handshake: DuelHandshake | undefined = hs
      ? {
          label: typeof hs.label === 'string' ? hs.label.slice(0, 26) : 'Handshake',
          startAt: clampNum(hs.startAt, 0, 0.85, aw[0]),
          endAt: clampNum(hs.endAt, 0.05, 0.95, aw[0] + 0.14),
          messages: Array.isArray(hs.messages)
            ? hs.messages.slice(0, 4).map((m) => {
                const mr = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
                return {
                  text: typeof mr.text === 'string' ? mr.text.slice(0, 14) : 'SYN',
                  dir: mr.dir === 'up' ? 'up' : 'down',
                  tone: safeColor(mr.tone, 'violet'),
                };
              })
            : [{ text: 'SYN', dir: 'down', tone: 'violet' }],
        }
      : undefined;

    return {
      name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 18) : defName,
      subtitle: typeof r.subtitle === 'string' ? r.subtitle.trim().slice(0, 34) : '',
      color: safeColor(r.color, defColor),
      senderIcon: safeIcon(r.senderIcon, 'laptop'),
      senderLabel: typeof r.senderLabel === 'string' ? r.senderLabel.trim().slice(0, 16) : 'sender',
      receiverIcon: safeIcon(r.receiverIcon, 'monitor'),
      receiverLabel: typeof r.receiverLabel === 'string' ? r.receiverLabel.trim().slice(0, 16) : 'receiver',
      slotCount,
      activeWindow: aw,
      handshake,
      packets,
      verdictTitle: typeof r.verdictTitle === 'string' ? r.verdictTitle.trim() : 'Terminé',
      verdictSub: typeof r.verdictSub === 'string' ? r.verdictSub.trim() : '',
      verdictTone: safeColor(r.verdictTone, defColor),
    };
  };

  const left = normalizeLane(obj.left, 'Option A', 'amber', [0.02, 0.44]);
  const right = normalizeLane(obj.right, 'Option B', 'blue', [0.46, 0.92]);
  if (left.packets.length === 0 || right.packets.length === 0) {
    return { ok: false, error: 'Un scénario "duel" nécessite au moins 1 paquet dans "left.packets" et "right.packets".' };
  }

  return {
    ok: true,
    scenario: {
      id,
      kind: 'duel',
      category,
      title,
      subtitle,
      accentHex,
      tags,
      defaultDurationSec,
      left,
      right,
      bottomTakeaway: typeof obj.bottomTakeaway === 'string' ? obj.bottomTakeaway.trim() : `${left.name} vs ${right.name}`,
      outroTakeaways,
    },
  };
}

/**
 * Parses either a single scenario JSON object OR an array of scenarios (for bulk batch import!).
 */
export function parseScenarioBatchJson(
  rawText: string,
): { ok: true; scenarios: SystemDesignScenario[] } | { ok: false; error: string } {
  try {
    const cleaned = extractJsonText(rawText);
    const parsed: unknown = JSON.parse(cleaned);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    if (list.length === 0) return { ok: false, error: 'Tableau JSON vide.' };
    const out: SystemDesignScenario[] = [];
    for (let i = 0; i < list.length; i++) {
      const res = validateAndNormalizeScenario(list[i]);
      if (!res.ok) return { ok: false, error: `Scénario #${i + 1} : ${res.error}` };
      out.push(res.scenario);
    }
    return { ok: true, scenarios: out };
  } catch (err) {
    return { ok: false, error: `JSON invalide : ${err instanceof Error ? err.message : String(err)}` };
  }
}

/**
 * 100% offline parametric synthesizer: turns ANY user prompt (e.g. "Kafka vs RabbitMQ",
 * "Client -> API Gateway -> Redis -> Postgres", "Stripe Webhook Idempotency") into a rich animated scenario!
 */
export function synthesizeScenarioFromPrompt(params: {
  prompt: string;
  preferredKind: 'auto' | 'storyboard' | 'duel';
  category: SystemDesignCategory;
  stepCount?: number;
  lang?: ScenarioLang;
}): SystemDesignScenario {
  const isEn = params.lang === 'en';
  const clean = params.prompt.trim() || 'API Gateway & Microservices';
  const vsMatch = clean.match(/^(.+?)\s+(?:vs\.?|versus|contre)\s+(.+)$/i);
  const useDuel = params.preferredKind === 'duel' || (params.preferredKind === 'auto' && Boolean(vsMatch));

  if (useDuel) {
    const leftName = (vsMatch?.[1] ?? clean.split(/[,/]/)[0] ?? (isEn ? 'Option A' : 'Approche A')).trim().slice(0, 18);
    const rightName = (vsMatch?.[2] ?? clean.split(/[,/]/)[1] ?? (isEn ? 'Option B' : 'Approche B')).trim().slice(0, 18);
    const slots = 6;
    const leftPackets: DuelPacketEvent[] = Array.from({ length: slots }, (_, i) => ({
      slot: i,
      label: String(i + 1),
      sendAt: 0.04 + i * 0.055,
      travelDur: 0.085,
      drop: i === 2 || i === 4,
    }));
    const rightPackets: DuelPacketEvent[] = Array.from({ length: slots }, (_, i) => ({
      slot: i,
      label: String(i + 1),
      sendAt: 0.54 + i * 0.055,
      travelDur: 0.075,
      drop: i === 2,
      retryAt: i === 2 ? 0.54 + i * 0.055 + 0.08 : undefined,
      ackLabel: `ACK ${i + 1}`,
      ackDur: 0.045,
    }));
    return {
      id: `gen_duel_${Date.now().toString(36)}`,
      kind: 'duel',
      category: params.category,
      title: `${leftName} vs ${rightName}`,
      subtitle: isEn ? `${slots} identical requests · sound on` : `${slots} requêtes identiques · avec son`,
      tags: [params.category, 'duel', 'custom'],
      defaultDurationSec: 18,
      left: {
        name: leftName,
        subtitle: isEn ? 'fast · best effort' : 'rapide · sans garantie',
        color: 'amber',
        senderIcon: 'laptop',
        senderLabel: 'client',
        receiverIcon: 'server',
        receiverLabel: isEn ? 'server' : 'serveur',
        slotCount: slots,
        activeWindow: [0.02, 0.44],
        packets: leftPackets,
        verdictTitle: isEn ? '2 of 6 dropped' : '2 sur 6 échoués',
        verdictSub: isEn ? 'min latency · loss possible' : 'latence min · risque perte',
        verdictTone: 'red',
      },
      right: {
        name: rightName,
        subtitle: isEn ? 'reliable · ACK + retry' : 'fiable · acquittement + retry',
        color: 'blue',
        senderIcon: 'laptop',
        senderLabel: 'client',
        receiverIcon: 'server',
        receiverLabel: isEn ? 'server' : 'serveur',
        slotCount: slots,
        activeWindow: [0.45, 0.94],
        handshake: {
          label: 'Handshake & Auth',
          startAt: 0.45,
          endAt: 0.53,
          messages: [
            { text: 'INIT', dir: 'down', tone: 'violet' },
            { text: 'READY', dir: 'up', tone: 'lime' },
          ],
        },
        packets: rightPackets,
        verdictTitle: isEn ? `${slots} of ${slots} delivered in order ✓` : `${slots} sur ${slots} livrés dans l’ordre ✓`,
        verdictSub: isEn ? 'maximum reliability' : 'fiabilité maximale',
        verdictTone: 'lime',
      },
      bottomTakeaway: isEn
        ? `speed → ${leftName}   |   reliability → ${rightName}`
        : `vitesse → ${leftName}   |   fiabilité → ${rightName}`,
      outroTakeaways: isEn
        ? [
            `Comparison: ${leftName} vs ${rightName}`,
            `${leftName} result: Ultra fast but tolerates packet drops`,
            `${rightName} result: Reliable delivery with ACK & retry`,
            `Key use: Pick based on latency vs integrity trade-off`,
          ]
        : [
            `Comparatif : ${leftName} face à ${rightName}`,
            `Résultat ${leftName} : Ultra rapide mais tolère des pertes`,
            `Résultat ${rightName} : Livraison fiable avec contrôle & retry`,
            `Usage clé : Choisir selon le compromis latence vs intégrité`,
          ],
    };
  }

  // Storyboard synthesis: parse arrow-separated pipeline or synthesize 5-tier architecture
  const arrowParts = clean.split(/->|→|>|\+/).map((s) => s.trim()).filter(Boolean);
  const inferIcon = (name: string): { icon: ArchIconId; color: ArchColorToken } => {
    const l = name.toLowerCase();
    if (l.includes('redis') || l.includes('cache')) return { icon: 'cache', color: 'red' };
    if (l.includes('db') || l.includes('sql') || l.includes('postgres') || l.includes('mongo')) return { icon: 'database', color: 'blue' };
    if (l.includes('kafka') || l.includes('queue') || l.includes('rabbit') || l.includes('event')) return { icon: 'queue', color: 'violet' };
    if (l.includes('gateway') || l.includes('api') || l.includes('nginx')) return { icon: 'gateway', color: 'amber' };
    if (l.includes('cdn') || l.includes('edge') || l.includes('cloudflare')) return { icon: 'cdn', color: 'cyan' };
    if (l.includes('dns')) return { icon: 'dns', color: 'cyan' };
    if (l.includes('auth') || l.includes('waf') || l.includes('sec') || l.includes('tls')) return { icon: 'shield', color: 'lime' };
    if (l.includes('proxy') || l.includes('mesh') || l.includes('sidecar') || l.includes('envoy')) return { icon: 'proxy_hex', color: 'violet' };
    if (l.includes('client') || l.includes('browser') || l.includes('front') || l.includes('react')) return { icon: 'browser', color: 'cyan' };
    if (l.includes('mobile') || l.includes('app')) return { icon: 'mobile', color: 'cyan' };
    if (l.includes('pay') || l.includes('stripe')) return { icon: 'card', color: 'rose' };
    if (l.includes('git') || l.includes('github') || l.includes('ci')) return { icon: 'code', color: 'amber' };
    if (l.includes('docker') || l.includes('k8s') || l.includes('pod') || l.includes('kube')) return { icon: 'server', color: 'blue' };
    if (l.includes('worker') || l.includes('job')) return { icon: 'worker', color: 'amber' };
    return { icon: 'server', color: 'rose' };
  };

  const labels =
    arrowParts.length >= 3
      ? arrowParts.slice(0, 5)
      : isEn
      ? ['Client', 'API Gateway', clean.slice(0, 18), 'Redis Cache', 'SQL Database']
      : ['Client', 'API Gateway', clean.slice(0, 18), 'Cache Redis', 'Base SQL'];

  const positions: Array<[number, number]> =
    labels.length === 3
      ? [[50, 22], [50, 52], [50, 80]]
      : labels.length === 4
      ? [[50, 18], [50, 44], [25, 76], [75, 76]]
      : [[50, 16], [50, 42], [20, 74], [50, 74], [80, 74]];

  const nodes: StoryboardNode[] = labels.map((lbl, i) => {
    const inf = inferIcon(lbl);
    return {
      id: `n${i + 1}`,
      label: lbl.slice(0, 16),
      icon: inf.icon,
      color: inf.color,
      x: positions[i][0],
      y: positions[i][1],
      shape: inf.icon === 'proxy_hex' ? 'hex' : 'box',
      alerts: i === 1 ? [{ kind: 'lock', tone: 'lime', fromStep: 2 }] : undefined,
    };
  });

  const edges: StoryboardEdge[] = [];
  if (nodes.length >= 2) edges.push({ id: 'e1', from: 'n1', to: 'n2', midBadge: { icon: 'lock', tone: 'lime', fromStep: 2 } });
  for (let i = 2; i < nodes.length; i++) {
    edges.push({ id: `e${i}`, from: 'n2', to: `n${i + 1}` });
  }

  const targetSteps = Math.max(4, Math.min(8, params.stepCount ?? 5));
  const baseSteps: StoryboardStep[] = isEn
    ? [
        {
          badge: 'INCOMING REQUEST',
          caption: `${nodes[0].label} sends a request toward ${nodes[1].label}`,
          highlightNodeIds: ['n1', 'n2'],
          packets: [{ edgeId: 'e1', label: 'REQ', color: 'cyan' }],
          soundCue: 'send',
        },
        {
          badge: 'ROUTING & AUTH',
          caption: `${nodes[1].label} authenticates, rate-limits, and routes downstream`,
          highlightNodeIds: ['n2'],
          packets: edges.slice(1).map((e) => ({ edgeId: e.id, label: 'ROUTE', color: 'amber' })),
          soundCue: 'lock',
        },
        {
          badge: 'FAULT RECOVERY',
          caption: 'On timeout, automatic retry with exponential backoff kicks in',
          highlightNodeIds: [nodes[2]?.id ?? 'n2'],
          packets: edges[1] ? [{ edgeId: edges[1].id, label: '503', color: 'red', dropAt: 0.58 }] : [],
          callout: { text: 'auto-retry', x: 30, y: 56, tone: 'amber' },
          soundCue: 'error',
        },
        {
          badge: 'PROCESS & RESPOND',
          caption: 'Aggregated response cached for subsequent sub-millisecond reads',
          highlightNodeIds: nodes.map((n) => n.id),
          packets: [
            ...(edges[1] ? [{ edgeId: edges[1].id, reverse: true, label: '200 OK', color: 'lime' as const }] : []),
            { edgeId: 'e1', reverse: true, label: 'JSON', color: 'lime', delayRatio: 0.35 },
          ],
          bottomViz: {
            kind: 'trace_bars',
            rows: [
              { label: nodes[0].label.slice(0, 8), start: 0.05, width: 0.85, color: 'cyan' },
              { label: nodes[1].label.slice(0, 8), start: 0.18, width: 0.62, color: 'amber' },
              { label: (nodes[2]?.label ?? 'DB').slice(0, 8), start: 0.32, width: 0.34, color: 'lime' },
            ],
          },
          soundCue: 'success',
        },
        {
          badge: 'LATENCY IMPACT',
          caption: 'Direct latency win from decoupling and caching',
          bottomViz: {
            kind: 'compare_bars',
            rows: [
              { label: 'naive', pct: 0.86, hatched: true, color: 'slate', valueText: '420 ms' },
              { label: 'optimized', pct: 0.24, color: 'lime', valueText: '48 ms' },
            ],
          },
          soundCue: 'success',
        },
      ]
    : [
        {
          badge: 'REQUÊTE ENTRANTE',
          caption: `${nodes[0].label} envoie une requête vers ${nodes[1].label}`,
          highlightNodeIds: ['n1', 'n2'],
          packets: [{ edgeId: 'e1', label: 'REQ', color: 'cyan' }],
          soundCue: 'send',
        },
        {
          badge: 'ROUTAGE & CONTRÔLE',
          caption: `${nodes[1].label} authentifie, applique le rate-limit et route`,
          highlightNodeIds: ['n2'],
          packets: edges.slice(1).map((e) => ({ edgeId: e.id, label: 'ROUTE', color: 'amber' })),
          soundCue: 'lock',
        },
        {
          badge: 'GESTION D’ERREUR',
          caption: 'En cas de timeout, retry automatique avec backoff',
          highlightNodeIds: [nodes[2]?.id ?? 'n2'],
          packets: edges[1] ? [{ edgeId: edges[1].id, label: '503', color: 'red', dropAt: 0.58 }] : [],
          callout: { text: 'auto-retry', x: 30, y: 56, tone: 'amber' },
          soundCue: 'error',
        },
        {
          badge: 'TRAITEMENT & RÉPONSE',
          caption: 'Réponse consolidée et mise en cache pour les prochains appels',
          highlightNodeIds: nodes.map((n) => n.id),
          packets: [
            ...(edges[1] ? [{ edgeId: edges[1].id, reverse: true, label: '200 OK', color: 'lime' as const }] : []),
            { edgeId: 'e1', reverse: true, label: 'JSON', color: 'lime', delayRatio: 0.35 },
          ],
          bottomViz: {
            kind: 'trace_bars',
            rows: [
              { label: nodes[0].label.slice(0, 8), start: 0.05, width: 0.85, color: 'cyan' },
              { label: nodes[1].label.slice(0, 8), start: 0.18, width: 0.62, color: 'amber' },
              { label: (nodes[2]?.label ?? 'DB').slice(0, 8), start: 0.32, width: 0.34, color: 'lime' },
            ],
          },
          soundCue: 'success',
        },
        {
          badge: 'BILAN LATENCE',
          caption: 'Gain direct grâce au découplage et au cache',
          bottomViz: {
            kind: 'compare_bars',
            rows: [
              { label: 'sans archi', pct: 0.86, hatched: true, color: 'slate', valueText: '420 ms' },
              { label: 'optimisé', pct: 0.24, color: 'lime', valueText: '48 ms' },
            ],
          },
          soundCue: 'success',
        },
      ];

  return {
    id: `gen_sb_${Date.now().toString(36)}`,
    kind: 'storyboard',
    category: params.category,
    title: clean.slice(0, 32),
    subtitle: isEn ? 'System Design' : CATEGORY_LABELS[params.category],
    tags: [params.category, 'storyboard', 'custom'],
    defaultDurationSec: Math.max(15, targetSteps * 4),
    nodes,
    groups: [
      { id: 'g_core', label: 'BACKEND CLUSTER', x: 8, y: 34, w: 84, h: 56, color: 'slate', fromStep: 1 },
    ],
    edges,
    steps: baseSteps.slice(0, targetSteps),
    outroTakeaways: isEn
      ? [
          `Architecture: ${clean.slice(0, 38)}`,
          `Components: ${nodes.map((n) => n.label).join(' → ')}`,
          `Key stages: Secure routing, fault tolerance & observability`,
          `Key use: High-availability resilient production systems`,
        ]
      : [
          `Architecture : ${clean.slice(0, 38)}`,
          `Composants : ${nodes.map((n) => n.label).join(' → ')}`,
          `Étapes clés : Routage sécurisé, tolérance aux pannes & observabilité`,
          `Usage clé : Systèmes résilients en production haute disponibilité`,
        ],
  };
}

export function buildAiScenarioPrompt(
  topic: string,
  preferredKind: 'auto' | 'storyboard' | 'duel',
  lang: ScenarioLang = 'fr',
): string {
  const isEn = lang === 'en';
  const kindRule =
    preferredKind === 'duel'
      ? isEn
        ? 'MUST use "kind": "duel".'
        : 'Utilise OBLIGATOIREMENT "kind": "duel".'
      : preferredKind === 'storyboard'
      ? isEn
        ? 'MUST use "kind": "storyboard" with 5 to 7 steps.'
        : 'Utilise OBLIGATOIREMENT "kind": "storyboard" avec 5 à 7 étapes.'
      : isEn
      ? 'Pick "kind": "duel" for an X vs Y comparison, otherwise "kind": "storyboard" (5 to 7 steps).'
      : 'Choisis "kind": "duel" si c’est une comparaison X vs Y, sinon "kind": "storyboard" (5 à 7 étapes).';

  const langInstr = isEn
    ? 'Write ALL titles, badges, captions, verdicts, and outroTakeaways in crisp natural ENGLISH.'
    : 'Rédige TOUS les titres, badges, légendes, verdicts et outroTakeaways en FRANÇAIS clair et idiomatique.';

  return `Tu es un architecte System Design qui crée des vidéos explicatives animées (Reels 9:16 / YouTube 16:9).
Génère UNIQUEMENT un objet JSON valide (sans texte avant ni après) décrivant le sujet suivant : "${topic}".
${kindRule}
${langInstr}

RÈGLES CRITIQUES (À RESPECTER IMPÉRATIVEMENT) :
1. NE METS JAMAIS "dropAt" sur un paquet normal ! "dropAt" fait EXPLOSER le paquet en CROIX ROUGE (X) en plein vol. Utilise "dropAt": 0.55 UNIQUEMENT sur une étape de panne/blocage/erreur explicite (avec "color": "red" et "soundCue": "error" ou "retry"). Sur tous les paquets qui réussissent (GET, POST, API, SQL, CACHE, 200 OK), OMETS COMPLÈTEMENT "dropAt" !
2. "midBadge" sur "edges" est OPTIONNEL : si tu l'ajoutes, "midBadge.icon" n'accepte QUE "lock" | "x" | "bolt" | "shield" | "warn" | "text" (JAMAIS "code", "cache", "database", "server"). Sinon ne mets pas "midBadge".
3. "shape" des nœuds : utilise "box" pour tous les services, clients, bases et caches ; réserve "hex" aux proxies/sidecars et "pill" uniquement à une barre horizontale centrée (x: 50, seule sur sa ligne).
4. Espace bien les nœuds (x entre 18 et 82, y entre 16 et 84) et inclus "highlightNodeIds" sur chaque étape.
5. Utilise "reverse": true sur un paquet quand la réponse remonte en sens inverse (ex. de SQL → API → Client).
6. Pour un grand sujet complet d'1 minute, utilise 9 à 12 étapes et "defaultDurationSec": 60 (sinon 5 à 7 étapes et 24 à 30s).

Schéma autorisé :
- category : "git_github" | "docker_k8s" | "network" | "backend" | "api" | "frontend" | "security" | "devops"
- colors autorisées : "amber" | "cyan" | "rose" | "violet" | "blue" | "lime" | "slate" | "red"
- icons autorisées (nœuds) : "cart" | "user" | "card" | "proxy_hex" | "control" | "server" | "database" | "cache" | "queue" | "laptop" | "monitor" | "mobile" | "browser" | "gateway" | "lb" | "cdn" | "dns" | "shield" | "lock" | "cloud" | "worker" | "code" | "webhook"
- Pour "storyboard" :
  { "id": "...", "kind": "storyboard", "category": "...", "title": "...", "subtitle": "Architecture", "tags": [...], "defaultDurationSec": 28,
    "nodes": [
      { "id": "n1", "label": "Client", "icon": "browser", "x": 50, "y": 16, "color": "cyan", "shape": "box" },
      { "id": "n2", "label": "API", "icon": "gateway", "x": 50, "y": 46, "color": "amber", "shape": "box", "techBadge": "REST" },
      { "id": "n3", "label": "Redis", "icon": "cache", "x": 24, "y": 78, "color": "rose", "shape": "box" },
      { "id": "n4", "label": "Postgres", "icon": "database", "x": 76, "y": 78, "color": "blue", "shape": "box" }
    ],
    "groups": [{ "id": "g1", "label": "BACKEND", "x": 10, "y": 36, "w": 80, "h": 54, "fromStep": 1 }],
    "edges": [
      { "id": "e1", "from": "n1", "to": "n2", "midBadge": { "icon": "lock", "tone": "lime", "fromStep": 1 } },
      { "id": "e2", "from": "n2", "to": "n3" },
      { "id": "e3", "from": "n2", "to": "n4" }
    ],
    "steps": [
      { "badge": "REQUÊTE CLIENT", "caption": "Le client envoie GET /items en HTTPS", "highlightNodeIds": ["n1", "n2"], "packets": [{ "edgeId": "e1", "label": "GET", "color": "cyan" }], "soundCue": "send" },
      { "badge": "CACHE MISS → SQL", "caption": "Absent de Redis, l'API lit Postgres", "highlightNodeIds": ["n2", "n4"], "packets": [{ "edgeId": "e3", "label": "SELECT", "color": "blue" }], "soundCue": "send" },
      { "badge": "RÉPONSE & CACHE", "caption": "Résultat mis en cache et renvoyé (200 OK)", "highlightNodeIds": ["n3", "n1"], "packets": [{ "edgeId": "e2", "label": "SET TTL", "color": "lime" }, { "edgeId": "e1", "reverse": true, "label": "200 OK", "color": "lime", "delayRatio": 0.3 }], "soundCue": "success" }
    ],
    "outroTakeaways": ["Résultat : ...", "Mécanisme : ...", "Compromis : ...", "Usage clé : ..."] }
- Pour "duel" :
  { "id": "...", "kind": "duel", "category": "...", "title": "A vs B", "subtitle": "6 requêtes · avec son", "tags": [...], "defaultDurationSec": 18,
    "left": { "name": "A", "subtitle": "...", "color": "amber", "senderIcon": "laptop", "senderLabel": "client", "receiverIcon": "server", "receiverLabel": "serveur", "slotCount": 6, "activeWindow": [0.02, 0.44], "packets": [{ "slot": 0, "label": "1", "sendAt": 0.05, "travelDur": 0.08, "drop": false }], "verdictTitle": "...", "verdictSub": "...", "verdictTone": "red" },
    "right": { ... "activeWindow": [0.46, 0.94], "handshake": { "label": "Handshake", "startAt": 0.46, "endAt": 0.54, "messages": [{ "text": "SYN", "dir": "down", "tone": "violet" }, { "text": "ACK", "dir": "up", "tone": "lime" }] }, ... },
    "bottomTakeaway": "... → A   |   ... → B",
    "outroTakeaways": ["Comparatif : ...", "Avantage A : ...", "Avantage B : ...", "Usage clé : ..."] }`;
}

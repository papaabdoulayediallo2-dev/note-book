import type {
  ArchColorToken,
  ArchIconId,
  DuelPacketEvent,
  DuelScenario,
  StoryboardBottomViz,
  StoryboardEdge,
  StoryboardGroup,
  StoryboardNode,
  StoryboardScenario,
  StoryboardStep,
  SystemDesignCategory,
} from './algoSystemDesignTypes.ts';

export type StoryboardLayoutKind = 'hub3' | 'pipe4' | 'diamond4' | 'vertical4' | 'triangle3' | 'mega6';

export interface CompactNodeSpec {
  label: string;
  sub?: string;
  icon: ArchIconId;
  color: ArchColorToken;
  shape?: 'box' | 'hex' | 'pill';
  tech?: string;
  fromStep?: number;
}

export interface CompactStepSpec {
  frBadge: string;
  frCaption: string;
  enBadge: string;
  enCaption: string;
  /** Edge index (0-based) or array of [edgeIdx, packetLabel, color, reverse?, dropAt?] */
  flows?: Array<[number, string, ArchColorToken, boolean?, number?]>;
  hi?: number[];
  calloutFr?: string;
  calloutEn?: string;
  calloutTone?: ArchColorToken;
  cue?: StoryboardStep['soundCue'];
  viz?: StoryboardBottomViz;
}

export interface CompactStoryboardBlueprint {
  id: string;
  category: SystemDesignCategory;
  layout: StoryboardLayoutKind;
  accent?: string;
  tags: string[];
  frTitle: string;
  frSubtitle: string;
  enTitle: string;
  enSubtitle: string;
  groupLabel?: string;
  nodes: CompactNodeSpec[];
  steps: CompactStepSpec[];
  frOutros: [string, string, string, string];
  enOutros: [string, string, string, string];
  lockEdgeIdx?: number;
  durationSec?: number;
}

export function makeBilingualStoryboard(bp: CompactStoryboardBlueprint): StoryboardScenario {
  const coordsByLayout: Record<StoryboardLayoutKind, Array<[number, number]>> = {
    hub3: [[50, 18], [50, 48], [20, 80], [50, 80], [80, 80]],
    pipe4: [[16, 48], [39, 48], [62, 48], [85, 48]],
    diamond4: [[18, 48], [50, 20], [50, 76], [82, 48]],
    vertical4: [[50, 14], [50, 38], [50, 62], [50, 86]],
    triangle3: [[20, 48], [52, 20], [82, 68]],
    mega6: [[50, 14], [24, 44], [76, 44], [20, 78], [50, 78], [80, 78]],
  };

  const pts = coordsByLayout[bp.layout];
  const nodes: StoryboardNode[] = bp.nodes.map((n, idx) => {
    const [x, y] = pts[idx] ?? [50, 50];
    return {
      id: `n${idx}`,
      label: n.label,
      sublabel: n.sub,
      icon: n.icon,
      x,
      y,
      color: n.color,
      shape: n.shape ?? (n.icon === 'proxy_hex' ? 'hex' : 'box'),
      techBadge: n.tech,
      fromStep: n.fromStep,
    };
  });

  const edgePairsByLayout: Record<StoryboardLayoutKind, Array<[number, number, 'orthogonal' | 'straight']>> = {
    hub3: [[0, 1, 'straight'], [1, 2, 'orthogonal'], [1, 3, 'straight'], [1, 4, 'orthogonal']],
    pipe4: [[0, 1, 'straight'], [1, 2, 'straight'], [2, 3, 'straight']],
    diamond4: [[0, 1, 'orthogonal'], [0, 2, 'orthogonal'], [1, 3, 'orthogonal'], [2, 3, 'orthogonal'], [1, 2, 'straight']],
    vertical4: [[0, 1, 'straight'], [1, 2, 'straight'], [2, 3, 'straight']],
    triangle3: [[0, 1, 'orthogonal'], [1, 2, 'orthogonal'], [0, 2, 'orthogonal']],
    mega6: [
      [0, 1, 'orthogonal'],
      [0, 2, 'orthogonal'],
      [1, 2, 'straight'],
      [1, 3, 'straight'],
      [2, 3, 'orthogonal'],
      [2, 4, 'orthogonal'],
      [2, 5, 'straight'],
      [3, 4, 'straight'],
      [4, 5, 'straight'],
    ],
  };

  const edges: StoryboardEdge[] = edgePairsByLayout[bp.layout]
    .filter(([a, b]) => a < nodes.length && b < nodes.length)
    .map(([a, b, route], idx) => ({
      id: `e${idx}`,
      from: `n${a}`,
      to: `n${b}`,
      route,
      midBadge:
        bp.lockEdgeIdx === idx
          ? { icon: 'lock', tone: 'lime', fromStep: 1 }
          : undefined,
    }));

  const groups: StoryboardGroup[] | undefined = bp.groupLabel
    ? [
        bp.layout === 'hub3' || bp.layout === 'mega6'
          ? { id: 'g0', label: bp.groupLabel, x: 8, y: 62, w: 84, h: 30, color: 'slate' }
          : bp.layout === 'diamond4'
          ? { id: 'g0', label: bp.groupLabel, x: 34, y: 8, w: 32, h: 80, color: 'slate' }
          : { id: 'g0', label: bp.groupLabel, x: 30, y: 26, w: 62, h: 46, color: 'slate' },
      ]
    : undefined;

  const steps: StoryboardStep[] = bp.steps.map((st) => ({
    badge: st.frBadge,
    caption: st.frCaption,
    highlightNodeIds: st.hi ? st.hi.map((i) => `n${i}`) : undefined,
    packets: (st.flows ?? [])
      .filter(([eIdx]) => eIdx < edges.length)
      .map(([eIdx, label, color, reverse, dropAt], k) => ({
        edgeId: `e${eIdx}`,
        label,
        color,
        reverse: Boolean(reverse),
        dropAt,
        delayRatio: k === 0 ? 0 : Math.min(0.45, k * 0.22),
      })),
    callout: st.calloutFr
      ? { text: st.calloutFr, x: 50, y: 34, tone: st.calloutTone ?? 'amber' }
      : undefined,
    bottomViz: st.viz,
    soundCue: st.cue ?? 'send',
  }));

  return {
    id: bp.id,
    kind: 'storyboard',
    category: bp.category,
    title: bp.frTitle,
    subtitle: bp.frSubtitle,
    accentHex: bp.accent,
    tags: bp.tags,
    defaultDurationSec: bp.durationSec ?? Math.max(16, Math.min(30, bp.steps.length * 4 + 4)),
    nodes,
    groups,
    edges,
    steps,
    outroTakeaways: bp.frOutros,
    en: {
      title: bp.enTitle,
      subtitle: bp.enSubtitle,
      steps: bp.steps.map((st) => ({
        badge: st.enBadge,
        caption: st.enCaption,
        calloutText: st.calloutEn,
      })),
      outroTakeaways: bp.enOutros,
    },
  };
}

export interface CompactDuelBlueprint {
  id: string;
  category: SystemDesignCategory;
  accent?: string;
  tags: string[];
  frTitle: string;
  frSubtitle: string;
  enTitle: string;
  enSubtitle: string;
  leftName: string;
  leftNameEn?: string;
  leftSubFr: string;
  leftSubEn: string;
  leftColor: ArchColorToken;
  leftSender: [ArchIconId, string];
  leftReceiver: [ArchIconId, string];
  leftLabels: string[];
  leftDrops?: number[];
  leftAck?: string;
  leftVerdictFr: [string, string];
  leftVerdictEn: [string, string];
  leftTone: ArchColorToken;
  rightName: string;
  rightNameEn?: string;
  rightSubFr: string;
  rightSubEn: string;
  rightColor: ArchColorToken;
  rightSender: [ArchIconId, string];
  rightReceiver: [ArchIconId, string];
  rightLabels: string[];
  rightDrops?: number[];
  rightRetry?: boolean;
  rightAck?: string;
  rightHandshake?: [string, string, string];
  rightVerdictFr: [string, string];
  rightVerdictEn: [string, string];
  rightTone: ArchColorToken;
  bottomFr: string;
  bottomEn: string;
  frOutros: [string, string, string, string];
  enOutros: [string, string, string, string];
}

function buildDuelPkts(
  labels: string[],
  start: number,
  end: number,
  drops: number[] = [],
  retry = false,
  ackPrefix?: string,
): DuelPacketEvent[] {
  const dropSet = new Set(drops);
  const n = Math.max(1, labels.length);
  const span = Math.max(0.15, end - start - 0.1);
  const gap = span / n;
  return labels.map((lbl, i) => {
    const isDrop = dropSet.has(i);
    const sendAt = Number(Math.min(0.9, start + i * gap).toFixed(3));
    return {
      slot: i,
      label: lbl,
      sendAt,
      travelDur: 0.062,
      drop: isDrop,
      retryAt: isDrop && retry ? Number(Math.min(0.93, sendAt + 0.055).toFixed(3)) : undefined,
      ackLabel: ackPrefix ? `${ackPrefix}` : undefined,
      ackDur: ackPrefix ? 0.034 : undefined,
    };
  });
}

export function makeBilingualDuel(bp: CompactDuelBlueprint): DuelScenario {
  const hsEnd = bp.rightHandshake ? 0.56 : 0.48;
  return {
    id: bp.id,
    kind: 'duel',
    category: bp.category,
    title: bp.frTitle,
    subtitle: bp.frSubtitle,
    accentHex: bp.accent,
    tags: bp.tags,
    defaultDurationSec: 18,
    left: {
      name: bp.leftName,
      subtitle: bp.leftSubFr,
      color: bp.leftColor,
      senderIcon: bp.leftSender[0],
      senderLabel: bp.leftSender[1],
      receiverIcon: bp.leftReceiver[0],
      receiverLabel: bp.leftReceiver[1],
      slotCount: bp.leftLabels.length,
      activeWindow: [0.02, 0.45],
      packets: buildDuelPkts(bp.leftLabels, 0.04, 0.43, bp.leftDrops, false, bp.leftAck),
      verdictTitle: bp.leftVerdictFr[0],
      verdictSub: bp.leftVerdictFr[1],
      verdictTone: bp.leftTone,
    },
    right: {
      name: bp.rightName,
      subtitle: bp.rightSubFr,
      color: bp.rightColor,
      senderIcon: bp.rightSender[0],
      senderLabel: bp.rightSender[1],
      receiverIcon: bp.rightReceiver[0],
      receiverLabel: bp.rightReceiver[1],
      slotCount: bp.rightLabels.length,
      activeWindow: [0.46, 0.94],
      handshake: bp.rightHandshake
        ? {
            label: bp.rightHandshake[0],
            startAt: 0.46,
            endAt: hsEnd,
            messages: [
              { text: bp.rightHandshake[1], dir: 'down', tone: 'violet' },
              { text: bp.rightHandshake[2], dir: 'up', tone: 'lime' },
            ],
          }
        : undefined,
      packets: buildDuelPkts(bp.rightLabels, hsEnd + 0.01, 0.92, bp.rightDrops, bp.rightRetry, bp.rightAck),
      verdictTitle: bp.rightVerdictFr[0],
      verdictSub: bp.rightVerdictFr[1],
      verdictTone: bp.rightTone,
    },
    bottomTakeaway: bp.bottomFr,
    outroTakeaways: bp.frOutros,
    en: {
      title: bp.enTitle,
      subtitle: bp.enSubtitle,
      leftName: bp.leftNameEn ?? bp.leftName,
      leftSubtitle: bp.leftSubEn,
      leftVerdictTitle: bp.leftVerdictEn[0],
      leftVerdictSub: bp.leftVerdictEn[1],
      rightName: bp.rightNameEn ?? bp.rightName,
      rightSubtitle: bp.rightSubEn,
      rightVerdictTitle: bp.rightVerdictEn[0],
      rightVerdictSub: bp.rightVerdictEn[1],
      bottomTakeaway: bp.bottomEn,
      outroTakeaways: bp.enOutros,
    },
  };
}

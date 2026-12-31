import type { GraphData } from './algorithms/algoGraphEngine';
import type { ArchIconStyle } from './systemDesign/algoSystemDesignIconLoader';
import type { SystemDesignScenario } from './systemDesign/algoSystemDesignTypes';

export type AlgoEmbedPayload =
  | {
      kind: 'graph';
      algo: string;
      graph: GraphData;
      sourceId: string;
      targetId: string;
      yenK?: number;
      code?: string;
    }
  | {
      kind: 'sort';
      algo: string;
      values: number[];
      motionMode?: 'physical' | 'instant';
      code?: string;
    }
  | {
      kind: 'grid';
      algo: string;
      grid: number[][];
      start: { r: number; c: number };
      goal: { r: number; c: number };
      heuristic?: string;
      allowDiagonal?: boolean;
      turnPenalty?: number;
    }
  | {
      kind: 'trees';
      mode: 'avl' | 'bst' | 'min_heap' | 'max_heap';
      values: number[];
      search: number | null;
    }
  | {
      kind: 'system_design';
      scenario: SystemDesignScenario;
      iconStyle?: ArchIconStyle;
    }
  | {
      kind: 'diagram';
      title: string;
      summary?: string;
      svgMarkup?: string;
      table?: { headers: string[]; rows: string[][] };
      code?: string;
    };

const liveSnapshots = new Map<string, AlgoEmbedPayload>();

export function setLiveAlgoSnapshot(tabId: string, payload: AlgoEmbedPayload): void {
  liveSnapshots.set(tabId, payload);
}

export function getLiveAlgoSnapshot(tabId: string): AlgoEmbedPayload | null {
  return liveSnapshots.get(tabId) ?? null;
}

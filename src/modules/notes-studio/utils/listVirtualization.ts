export interface VirtualWindowParams {
  totalCount: number;
  itemHeight: number;
  scrollTop: number;
  viewportHeight: number;
  overscan?: number;
  threshold?: number;
}

export interface VirtualWindowResult {
  startIdx: number;
  endIdx: number;
  topSpacerPx: number;
  bottomSpacerPx: number;
  isVirtualized: boolean;
}

/**
 * Computes windowed slice indices & padding spacers so lists of 1,000+ notes render only visible rows.
 */
export function computeVirtualWindow({
  totalCount,
  itemHeight,
  scrollTop,
  viewportHeight,
  overscan = 5,
  threshold = 50,
}: VirtualWindowParams): VirtualWindowResult {
  if (totalCount <= threshold || itemHeight <= 0) {
    return {
      startIdx: 0,
      endIdx: totalCount,
      topSpacerPx: 0,
      bottomSpacerPx: 0,
      isVirtualized: false,
    };
  }
  const safeHeight = Math.max(itemHeight, viewportHeight);
  const safeScrollTop = Math.max(0, scrollTop);
  const rawStart = Math.floor(safeScrollTop / itemHeight);
  const visibleCount = Math.ceil(safeHeight / itemHeight);
  const startIdx = Math.max(0, rawStart - overscan);
  const endIdx = Math.min(totalCount, rawStart + visibleCount + overscan);
  return {
    startIdx,
    endIdx,
    topSpacerPx: startIdx * itemHeight,
    bottomSpacerPx: Math.max(0, (totalCount - endIdx) * itemHeight),
    isVirtualized: true,
  };
}

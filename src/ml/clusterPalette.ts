export const CLUSTER_PALETTE = [
  '#2B5B6C', // 0 Deep Teal
  '#5C7A52', // 1 Sage Olive
  '#8C5A3C', // 2 Warm Terracotta
  '#5B4E77', // 3 Muted Plum
  '#B5892E', // 4 Ochre Gold
  '#3E6B89', // 5 Slate Blue
  '#8E4A5C', // 6 Dusty Rose
  '#4A6B5D', // 7 Pine
  '#7A6A53', // 8 Umber
  '#4B5563', // 9 Charcoal Slate
] as const;

export const SELECTED_CLUSTER_COLOR = '#FF5A1F';

export function getClusterColor(clusterId: number, selectedClusterId: number | null): string {
  if (selectedClusterId !== null && clusterId === selectedClusterId) {
    return SELECTED_CLUSTER_COLOR;
  }
  return CLUSTER_PALETTE[((clusterId % CLUSTER_PALETTE.length) + CLUSTER_PALETTE.length) % CLUSTER_PALETTE.length];
}

export type MarkerShape = 'circle' | 'square' | 'triangle' | 'diamond' | 'cross';

const MARKER_SHAPES: MarkerShape[] = ['circle', 'square', 'triangle', 'diamond', 'cross'];

export function getClusterMarkerShape(clusterId: number): MarkerShape {
  return MARKER_SHAPES[((clusterId % MARKER_SHAPES.length) + MARKER_SHAPES.length) % MARKER_SHAPES.length];
}

/**
 * Andrew's monotone chain 2D convex hull for geometric cluster outlines.
 */
export function computeConvexHull(points: Array<[number, number]>): Array<[number, number]> {
  if (points.length <= 2) return points;
  const sorted = [...points].sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));

  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const lower: Array<[number, number]> = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: Array<[number, number]> = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

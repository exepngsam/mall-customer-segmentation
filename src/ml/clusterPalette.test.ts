import { describe, expect, it } from 'vitest';
import {
  CLUSTER_PALETTE,
  SELECTED_CLUSTER_COLOR,
  computeConvexHull,
  getClusterColor,
} from './clusterPalette';

describe('clusterPalette and convex hull', () => {
  it('reserves accent orange for selected cluster only', () => {
    for (let c = 0; c < 10; c++) {
      expect(CLUSTER_PALETTE[c].toUpperCase()).not.toBe(SELECTED_CLUSTER_COLOR);
      expect(getClusterColor(c, null)).toBe(CLUSTER_PALETTE[c]);
    }
    expect(getClusterColor(2, 2)).toBe(SELECTED_CLUSTER_COLOR);
    expect(getClusterColor(1, 2)).toBe(CLUSTER_PALETTE[1]);
  });

  it('computes 2D convex hull excluding interior points', () => {
    const pts: Array<[number, number]> = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
      [5, 5],
      [3, 7],
    ];
    const hull = computeConvexHull(pts);
    expect(hull).toHaveLength(4);
    expect(hull).not.toContainEqual([5, 5]);
    expect(hull).not.toContainEqual([3, 7]);
  });
});

import {
  DendrogramNode,
  DistanceMetric,
  HierarchicalLinkage,
  HierarchicalResult,
  PreprocessedRecord,
} from './types';
import { computeClusterOriginalMeans } from './kmeans';
import { computeClusterSizes } from './metrics';

export const HIERARCHICAL_MAX_ROWS = 5000;

function pairwiseDistance(a: number[], b: number[], metric: DistanceMetric): number {
  if (metric === 'euclidean') {
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      const d = a[i] - b[i];
      s += d * d;
    }
    return Math.sqrt(s);
  }
  if (metric === 'manhattan') {
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      s += Math.abs(a[i] - b[i]);
    }
    return s;
  }
  // Cosine distance: 1 - cos(theta)
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return Math.max(0, 1 - dot / denom);
}

interface InternalCluster {
  id: number;
  size: number;
  node: DendrogramNode;
}

export interface LinkageResult {
  merges: Array<{ leftId: number; rightId: number; height: number; size: number; newNode: DendrogramNode }>;
  root: DendrogramNode;
}

/**
 * Computes full agglomerative linkage tree matching scipy/scikit-learn formulas.
 */
export function computeLinkageTree(
  matrix: number[][],
  linkage: HierarchicalLinkage,
  metric: DistanceMetric,
  leafLabels?: string[]
): LinkageResult {
  const n = matrix.length;
  if (n > HIERARCHICAL_MAX_ROWS) {
    throw new Error(
      `Hierarchical clustering is capped at ${HIERARCHICAL_MAX_ROWS.toLocaleString()} rows to prevent excessive memory usage (received ${n} rows).`
    );
  }
  if (linkage === 'ward' && metric !== 'euclidean') {
    throw new Error('Ward linkage minimizes within-cluster variance and supports Euclidean distance only.');
  }
  if (n < 2) {
    throw new Error('At least 2 rows are required for hierarchical clustering.');
  }

  // Condensed or symmetric Float64Array distance matrix indexed over active slots 0..n-1
  // For N <= 5000, N*(N-1)/2 floats ~ 12.5M entries -> ~100 MB max; for N=200 it's tiny (19,900).
  const active: Array<InternalCluster | null> = Array.from({ length: n }, (_, i) => ({
    id: i,
    size: 1,
    node: {
      id: i,
      height: 0,
      size: 1,
      leafIndices: [i],
      label: leafLabels ? leafLabels[i] : String(i + 1),
    },
  }));

  // Maintain pairwise distances between active cluster slots (stored in symmetric array of size n*n for O(1) lookup;
  // for n=200 this is 320 KB, for n=5000 use Float32Array -> 100MB, well within browser limits).
  const dist = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = pairwiseDistance(matrix[i], matrix[j], metric);
      dist[i * n + j] = d;
      dist[j * n + i] = d;
    }
  }

  let nextNodeId = n;
  const merges: LinkageResult['merges'] = [];

  for (let step = 0; step < n - 1; step++) {
    // Find minimum pairwise distance across active clusters
    let bestI = -1;
    let bestJ = -1;
    let bestDist = Infinity;

    for (let i = 0; i < n; i++) {
      if (!active[i]) continue;
      const rowOffset = i * n;
      for (let j = i + 1; j < n; j++) {
        if (!active[j]) continue;
        const d = dist[rowOffset + j];
        if (d < bestDist) {
          bestDist = d;
          bestI = i;
          bestJ = j;
        }
      }
    }

    const clA = active[bestI]!;
    const clB = active[bestJ]!;
    const sizeA = clA.size;
    const sizeB = clB.size;
    const newSize = sizeA + sizeB;

    const mergedNode: DendrogramNode = {
      id: nextNodeId++,
      left: clA.node,
      right: clB.node,
      height: bestDist,
      size: newSize,
      leafIndices: [...clA.node.leafIndices, ...clB.node.leafIndices],
    };

    merges.push({
      leftId: clA.id,
      rightId: clB.id,
      height: bestDist,
      size: newSize,
      newNode: mergedNode,
    });

    // Update distances from merged cluster (stored at slot bestI) to every other active slot m
    for (let m = 0; m < n; m++) {
      if (!active[m] || m === bestI || m === bestJ) continue;
      const dAM = dist[bestI * n + m];
      const dBM = dist[bestJ * n + m];
      const sizeM = active[m]!.size;
      let dNew = 0;

      if (linkage === 'single') {
        dNew = Math.min(dAM, dBM);
      } else if (linkage === 'complete') {
        dNew = Math.max(dAM, dBM);
      } else if (linkage === 'average') {
        dNew = (sizeA * dAM + sizeB * dBM) / newSize;
      } else {
        // Exact Ward Lance-Williams update (matches scipy/sklearn)
        const num =
          (sizeA + sizeM) * (dAM * dAM) +
          (sizeB + sizeM) * (dBM * dBM) -
          sizeM * (bestDist * bestDist);
        dNew = Math.sqrt(Math.max(0, num / (newSize + sizeM)));
      }

      dist[bestI * n + m] = dNew;
      dist[m * n + bestI] = dNew;
    }

    active[bestI] = {
      id: mergedNode.id,
      size: newSize,
      node: mergedNode,
    };
    active[bestJ] = null;
  }

  const root = active.find((x): x is InternalCluster => x !== null)!.node;
  return { merges, root };
}

/**
 * Truncates a dendrogram to at most maxLeaves visible subtrees by collapsing the lowest merges,
 * keeping the top structure and cut line crisp and readable.
 */
export function truncateDendrogram(
  root: DendrogramNode,
  maxLeaves = 36
): { node: DendrogramNode; truncatedFrom?: number } {
  if (root.size <= maxLeaves) {
    return { node: root };
  }

  // Expand nodes with highest merge height first until we have maxLeaves visible leaves
  const frontier: DendrogramNode[] = [root];
  const expanded = new Set<number>();

  while (frontier.length < maxLeaves) {
    let bestIdx = -1;
    let bestH = -1;
    for (let i = 0; i < frontier.length; i++) {
      const node = frontier[i];
      if (node.left && node.right && node.height > bestH) {
        bestH = node.height;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;
    const chosen = frontier.splice(bestIdx, 1)[0];
    expanded.add(chosen.id);
    frontier.push(chosen.left!, chosen.right!);
  }

  function rebuild(node: DendrogramNode): DendrogramNode {
    if (!node.left || !node.right || !expanded.has(node.id)) {
      return {
        id: node.id,
        height: 0,
        size: node.size,
        leafIndices: node.leafIndices,
        label: node.size > 1 ? `(${node.size})` : node.label,
      };
    }
    const left = rebuild(node.left);
    const right = rebuild(node.right);
    return {
      id: node.id,
      left,
      right,
      height: node.height,
      size: node.size,
      leafIndices: node.leafIndices,
    };
  }

  return { node: rebuild(root), truncatedFrom: root.size };
}

export function extractClustersAtK(
  linkageResult: LinkageResult,
  nRows: number,
  k: number
): { labels: number[]; cutHeight: number } {
  const { merges } = linkageResult;
  // Number of merges to apply to reach k clusters = nRows - k
  const mergesToApply = Math.max(0, Math.min(merges.length, nRows - k));
  const mergeHeights = merges.map((m) => m.height);

  // Height of cut line sits halfway between the last applied merge and the next merge
  const lastMergedH = mergesToApply > 0 ? mergeHeights[mergesToApply - 1] : 0;
  const nextMergeH = mergesToApply < mergeHeights.length ? mergeHeights[mergesToApply] : lastMergedH * 1.1;
  const cutHeight = 0.5 * (lastMergedH + nextMergeH);

  // Collect roots of the k remaining subtrees after mergesToApply merges
  const activeRoots = new Map<number, DendrogramNode>();
  for (let i = 0; i < nRows; i++) {
    activeRoots.set(i, { id: i, height: 0, size: 1, leafIndices: [i] });
  }
  for (let m = 0; m < mergesToApply; m++) {
    const merge = merges[m];
    activeRoots.delete(merge.leftId);
    activeRoots.delete(merge.rightId);
    activeRoots.set(merge.newNode.id, merge.newNode);
  }

  const labels = new Array(nRows).fill(0);
  let clusterId = 0;
  for (const subtree of activeRoots.values()) {
    for (const leafIdx of subtree.leafIndices) {
      labels[leafIdx] = clusterId;
    }
    clusterId++;
  }

  return { labels, cutHeight };
}

export function runHierarchicalClustering(
  matrix: number[][],
  records: PreprocessedRecord[],
  k: number,
  linkage: HierarchicalLinkage,
  metric: DistanceMetric
): HierarchicalResult {
  const leafLabels = records.map((r) => (r.CustomerID !== null ? `#${r.CustomerID}` : `R${r.rowIndex}`));
  const tree = computeLinkageTree(matrix, linkage, metric, leafLabels);
  const { labels, cutHeight } = extractClustersAtK(tree, matrix.length, k);
  const { node: displayTree, truncatedFrom } = truncateDendrogram(tree.root, 36);

  return {
    k,
    linkage,
    metric,
    labels,
    clusterMeansOriginal: computeClusterOriginalMeans(records, labels, k),
    clusterSizes: computeClusterSizes(labels, k),
    dendrogram: displayTree,
    cutHeight,
    truncatedFrom,
  };
}

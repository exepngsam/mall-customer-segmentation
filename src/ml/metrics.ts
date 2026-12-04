import { AlgorithmMetrics } from './types';

export function euclideanDistanceSq(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return sum;
}

export function euclideanDistance(a: number[], b: number[]): number {
  return Math.sqrt(euclideanDistanceSq(a, b));
}

export function countDistinctVectors(matrix: number[][]): number {
  const seen = new Set<string>();
  for (const row of matrix) {
    seen.add(row.map((v) => v.toFixed(9)).join('|'));
  }
  return seen.size;
}

export function computeClusterSizes(labels: number[], k: number): number[] {
  const sizes = new Array(k).fill(0);
  for (const lbl of labels) {
    if (lbl >= 0 && lbl < k) {
      sizes[lbl]++;
    }
  }
  return sizes;
}

/**
 * Mean Silhouette Coefficient (Euclidean), matching sklearn.metrics.silhouette_score.
 */
export function computeSilhouetteScore(matrix: number[][], labels: number[]): number {
  const n = matrix.length;
  if (n < 2) return 0;

  const uniqueClusters = Array.from(new Set(labels));
  if (uniqueClusters.length < 2 || uniqueClusters.length >= n) return 0;

  const clusterIndices = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const c = labels[i];
    const list = clusterIndices.get(c) ?? [];
    list.push(i);
    clusterIndices.set(c, list);
  }

  let totalSil = 0;
  for (let i = 0; i < n; i++) {
    const ownCluster = labels[i];
    const ownMembers = clusterIndices.get(ownCluster) ?? [];
    if (ownMembers.length <= 1) {
      // scikit-learn defines silhouette as 0 for singleton clusters
      continue;
    }

    let sumOwn = 0;
    for (const j of ownMembers) {
      if (j !== i) {
        sumOwn += euclideanDistance(matrix[i], matrix[j]);
      }
    }
    const a = sumOwn / (ownMembers.length - 1);

    let b = Infinity;
    for (const [c, members] of clusterIndices.entries()) {
      if (c === ownCluster || members.length === 0) continue;
      let sumOther = 0;
      for (const j of members) {
        sumOther += euclideanDistance(matrix[i], matrix[j]);
      }
      const meanDist = sumOther / members.length;
      if (meanDist < b) {
        b = meanDist;
      }
    }

    const denom = Math.max(a, b);
    if (denom > 0 && Number.isFinite(b)) {
      totalSil += (b - a) / denom;
    }
  }

  return totalSil / n;
}

/**
 * Davies-Bouldin Index (lower is better), matching sklearn.metrics.davies_bouldin_score.
 */
export function computeDaviesBouldinScore(matrix: number[][], labels: number[]): number {
  const n = matrix.length;
  if (n < 2) return 0;
  const dims = matrix[0]?.length ?? 0;

  const clusters = Array.from(new Set(labels)).sort((a, b) => a - b);
  const k = clusters.length;
  if (k < 2) return 0;

  const centroids: number[][] = [];
  const scatters: number[] = [];

  for (const c of clusters) {
    const members: number[] = [];
    for (let i = 0; i < n; i++) {
      if (labels[i] === c) members.push(i);
    }
    const centroid = new Array(dims).fill(0);
    for (const idx of members) {
      for (let d = 0; d < dims; d++) {
        centroid[d] += matrix[idx][d];
      }
    }
    for (let d = 0; d < dims; d++) {
      centroid[d] /= members.length;
    }

    let scatter = 0;
    for (const idx of members) {
      scatter += euclideanDistance(matrix[idx], centroid);
    }
    scatter /= members.length;

    centroids.push(centroid);
    scatters.push(scatter);
  }

  let dbSum = 0;
  for (let i = 0; i < k; i++) {
    let maxRatio = 0;
    for (let j = 0; j < k; j++) {
      if (i === j) continue;
      const dist = euclideanDistance(centroids[i], centroids[j]);
      if (dist > 0) {
        const ratio = (scatters[i] + scatters[j]) / dist;
        if (ratio > maxRatio) maxRatio = ratio;
      }
    }
    dbSum += maxRatio;
  }

  return dbSum / k;
}

/**
 * Calinski-Harabasz Index (higher is better), matching sklearn.metrics.calinski_harabasz_score.
 */
export function computeCalinskiHarabaszScore(matrix: number[][], labels: number[]): number {
  const n = matrix.length;
  const dims = matrix[0]?.length ?? 0;
  const clusters = Array.from(new Set(labels)).sort((a, b) => a - b);
  const k = clusters.length;
  if (k < 2 || k >= n) return 0;

  const overallMean = new Array(dims).fill(0);
  for (let i = 0; i < n; i++) {
    for (let d = 0; d < dims; d++) {
      overallMean[d] += matrix[i][d];
    }
  }
  for (let d = 0; d < dims; d++) {
    overallMean[d] /= n;
  }

  let extraDispersion = 0; // Between-group dispersion
  let intraDispersion = 0; // Within-group dispersion

  for (const c of clusters) {
    const members: number[] = [];
    for (let i = 0; i < n; i++) {
      if (labels[i] === c) members.push(i);
    }
    const centroid = new Array(dims).fill(0);
    for (const idx of members) {
      for (let d = 0; d < dims; d++) {
        centroid[d] += matrix[idx][d];
      }
    }
    for (let d = 0; d < dims; d++) {
      centroid[d] /= members.length;
    }

    extraDispersion += members.length * euclideanDistanceSq(centroid, overallMean);
    for (const idx of members) {
      intraDispersion += euclideanDistanceSq(matrix[idx], centroid);
    }
  }

  if (intraDispersion === 0) return 1;
  return (extraDispersion / (k - 1)) / (intraDispersion / (n - k));
}

function comb2(n: number): number {
  return n < 2 ? 0 : (n * (n - 1)) / 2;
}

/**
 * Adjusted Rand Index (ARI), matching sklearn.metrics.adjusted_rand_score.
 */
export function computeAdjustedRandIndex(labelsA: number[], labelsB: number[]): number {
  const n = labelsA.length;
  if (n !== labelsB.length || n < 2) return 0;

  const mapA = new Map<number, number>();
  const mapB = new Map<number, number>();
  const idxA: number[] = [];
  const idxB: number[] = [];

  for (let i = 0; i < n; i++) {
    if (!mapA.has(labelsA[i])) mapA.set(labelsA[i], mapA.size);
    if (!mapB.has(labelsB[i])) mapB.set(labelsB[i], mapB.size);
    idxA.push(mapA.get(labelsA[i])!);
    idxB.push(mapB.get(labelsB[i])!);
  }

  const r = mapA.size;
  const c = mapB.size;
  const contingency: number[][] = Array.from({ length: r }, () => new Array(c).fill(0));
  const rowSums = new Array(r).fill(0);
  const colSums = new Array(c).fill(0);

  for (let i = 0; i < n; i++) {
    contingency[idxA[i]][idxB[i]]++;
    rowSums[idxA[i]]++;
    colSums[idxB[i]]++;
  }

  let sumCombCij = 0;
  for (let i = 0; i < r; i++) {
    for (let j = 0; j < c; j++) {
      sumCombCij += comb2(contingency[i][j]);
    }
  }
  const sumCombA = rowSums.reduce((acc, v) => acc + comb2(v), 0);
  const sumCombB = colSums.reduce((acc, v) => acc + comb2(v), 0);
  const totalComb = comb2(n);
  if (totalComb === 0) return 1;

  const expectedIndex = (sumCombA * sumCombB) / totalComb;
  const maxIndex = 0.5 * (sumCombA + sumCombB);
  const denom = maxIndex - expectedIndex;
  if (denom === 0) return sumCombCij === expectedIndex ? 1 : 0;

  return (sumCombCij - expectedIndex) / denom;
}

/**
 * Optimal 1-to-1 permutation aligning targetLabels to referenceLabels by maximum overlap.
 * Ensures cluster numbers and colours stay consistent across K-Means and Hierarchical clustering.
 */
export function alignClusterLabels(
  referenceLabels: number[],
  targetLabels: number[],
  k: number
): { alignedLabels: number[]; map: number[] } {
  const overlap: number[][] = Array.from({ length: k }, () => new Array(k).fill(0));
  for (let i = 0; i < referenceLabels.length; i++) {
    const refC = referenceLabels[i];
    const tgtC = targetLabels[i];
    if (refC >= 0 && refC < k && tgtC >= 0 && tgtC < k) {
      overlap[tgtC][refC]++;
    }
  }

  // Exact assignment search via branch-and-bound (fast for k <= 10)
  let bestScore = -1;
  let bestPerm = Array.from({ length: k }, (_, i) => i);
  const usedRef = new Array(k).fill(false);
  const currentPerm = new Array(k).fill(0);

  // Upper bound remaining overlap per row
  const rowMax = overlap.map((row) => Math.max(...row));
  const suffixUpper = new Array(k + 1).fill(0);
  for (let i = k - 1; i >= 0; i--) {
    suffixUpper[i] = suffixUpper[i + 1] + rowMax[i];
  }

  function search(tgtIdx: number, scoreSoFar: number) {
    if (scoreSoFar + suffixUpper[tgtIdx] <= bestScore) return;
    if (tgtIdx === k) {
      if (scoreSoFar > bestScore) {
        bestScore = scoreSoFar;
        bestPerm = [...currentPerm];
      }
      return;
    }
    // Order candidates by descending overlap for strong pruning
    const candidates = Array.from({ length: k }, (_, r) => r)
      .filter((r) => !usedRef[r])
      .sort((a, b) => overlap[tgtIdx][b] - overlap[tgtIdx][a]);

    for (const refIdx of candidates) {
      usedRef[refIdx] = true;
      currentPerm[tgtIdx] = refIdx;
      search(tgtIdx + 1, scoreSoFar + overlap[tgtIdx][refIdx]);
      usedRef[refIdx] = false;
    }
  }

  search(0, 0);

  const alignedLabels = targetLabels.map((lbl) => (lbl >= 0 && lbl < k ? bestPerm[lbl] : lbl));
  return { alignedLabels, map: bestPerm };
}

export function evaluateClustering(
  algorithm: 'kmeans' | 'hierarchical',
  matrix: number[][],
  labels: number[],
  k: number
): AlgorithmMetrics {
  return {
    algorithm,
    k,
    silhouette: computeSilhouetteScore(matrix, labels),
    daviesBouldin: computeDaviesBouldinScore(matrix, labels),
    calinskiHarabasz: computeCalinskiHarabaszScore(matrix, labels),
    clusterSizes: computeClusterSizes(labels, k),
  };
}

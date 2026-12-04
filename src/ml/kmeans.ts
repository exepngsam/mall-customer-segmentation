import { KMeansResult, KMeansSweepPoint, PreprocessedRecord } from './types';
import { computeClusterSizes, computeSilhouetteScore, euclideanDistanceSq } from './metrics';

function createRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function initKMeansPlusPlus(matrix: number[][], k: number, rng: () => number): number[][] {
  const n = matrix.length;
  const dims = matrix[0].length;
  const centroids: number[][] = [];

  const firstIdx = Math.floor(rng() * n);
  centroids.push([...matrix[firstIdx]]);

  const minDists = new Array(n).fill(Infinity);
  for (let c = 1; c < k; c++) {
    const lastCentroid = centroids[c - 1];
    let totalWeight = 0;
    for (let i = 0; i < n; i++) {
      const d2 = euclideanDistanceSq(matrix[i], lastCentroid);
      if (d2 < minDists[i]) minDists[i] = d2;
      totalWeight += minDists[i];
    }

    if (totalWeight <= 0) {
      // Fallback when remaining points coincide with existing centroids
      const fallbackIdx = Math.floor(rng() * n);
      centroids.push([...matrix[fallbackIdx]]);
      continue;
    }

    let r = rng() * totalWeight;
    let chosenIdx = n - 1;
    for (let i = 0; i < n; i++) {
      r -= minDists[i];
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }
    centroids.push(matrix[chosenIdx].slice(0, dims));
  }

  return centroids;
}

export interface KMeansIterationTrace {
  iteration: number;
  centroidsScaled: number[][];
  labels: number[];
  wcss: number;
}

function runSingleKMeans(
  matrix: number[][],
  k: number,
  maxIter: number,
  tol: number,
  rng: () => number,
  recordTrace = false
): {
  labels: number[];
  centroids: number[][];
  wcss: number;
  iterations: number;
  trace: KMeansIterationTrace[];
} {
  const n = matrix.length;
  const dims = matrix[0].length;
  let centroids = initKMeansPlusPlus(matrix, k, rng);
  let labels = new Array(n).fill(0);
  let iterations = 0;
  const trace: KMeansIterationTrace[] = [];

  if (recordTrace) {
    let initWcss = 0;
    const initLabels = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      let bestC = 0;
      let bestD2 = Infinity;
      for (let c = 0; c < k; c++) {
        const d2 = euclideanDistanceSq(matrix[i], centroids[c]);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestC = c;
        }
      }
      initLabels[i] = bestC;
      initWcss += bestD2;
    }
    trace.push({
      iteration: 0,
      centroidsScaled: centroids.map((c) => [...c]),
      labels: initLabels,
      wcss: initWcss,
    });
  }

  for (let iter = 0; iter < maxIter; iter++) {
    iterations = iter + 1;
    const pointDistSq = new Array(n).fill(0);

    // Assignment step
    for (let i = 0; i < n; i++) {
      let bestC = 0;
      let bestD2 = Infinity;
      for (let c = 0; c < k; c++) {
        const d2 = euclideanDistanceSq(matrix[i], centroids[c]);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestC = c;
        }
      }
      labels[i] = bestC;
      pointDistSq[i] = bestD2;
    }

    // Check empty clusters & rescue by assigning farthest point
    const counts = new Array(k).fill(0);
    for (const lbl of labels) counts[lbl]++;

    for (let c = 0; c < k; c++) {
      if (counts[c] === 0) {
        let farthestIdx = 0;
        let maxD2 = -1;
        for (let i = 0; i < n; i++) {
          if (counts[labels[i]] > 1 && pointDistSq[i] > maxD2) {
            maxD2 = pointDistSq[i];
            farthestIdx = i;
          }
        }
        counts[labels[farthestIdx]]--;
        labels[farthestIdx] = c;
        counts[c] = 1;
        pointDistSq[farthestIdx] = 0;
      }
    }

    // Update step
    const newCentroids = Array.from({ length: k }, () => new Array(dims).fill(0));
    for (let i = 0; i < n; i++) {
      const c = labels[i];
      for (let d = 0; d < dims; d++) {
        newCentroids[c][d] += matrix[i][d];
      }
    }
    for (let c = 0; c < k; c++) {
      const cnt = counts[c];
      if (cnt > 0) {
        for (let d = 0; d < dims; d++) {
          newCentroids[c][d] /= cnt;
        }
      }
    }

    // Convergence check (Frobenius norm squared of centroid shift)
    let shiftSq = 0;
    for (let c = 0; c < k; c++) {
      shiftSq += euclideanDistanceSq(centroids[c], newCentroids[c]);
    }
    centroids = newCentroids;

    if (recordTrace) {
      let stepWcss = 0;
      for (let i = 0; i < n; i++) {
        stepWcss += euclideanDistanceSq(matrix[i], centroids[labels[i]]);
      }
      trace.push({
        iteration: iterations,
        centroidsScaled: centroids.map((c) => [...c]),
        labels: [...labels],
        wcss: stepWcss,
      });
    }

    if (shiftSq <= tol * tol) {
      break;
    }
  }

  // Final assignment + WCSS
  let wcss = 0;
  for (let i = 0; i < n; i++) {
    let bestC = 0;
    let bestD2 = Infinity;
    for (let c = 0; c < k; c++) {
      const d2 = euclideanDistanceSq(matrix[i], centroids[c]);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestC = c;
      }
    }
    labels[i] = bestC;
    wcss += bestD2;
  }

  return { labels, centroids, wcss, iterations, trace };
}

export function computeClusterOriginalMeans(
  records: PreprocessedRecord[],
  labels: number[],
  k: number
): Record<string, number>[] {
  const result: Record<string, number>[] = [];
  for (let c = 0; c < k; c++) {
    const members = records.filter((_, i) => labels[i] === c);
    if (members.length === 0) {
      result.push({
        Age: 0,
        'Annual Income (k$)': 0,
        'Spending Score (1-100)': 0,
      });
      continue;
    }
    const meanAge = members.reduce((s, r) => s + r.Age, 0) / members.length;
    const meanInc = members.reduce((s, r) => s + r['Annual Income (k$)'], 0) / members.length;
    const meanSpend =
      members.reduce((s, r) => s + r['Spending Score (1-100)'], 0) / members.length;
    result.push({
      Age: meanAge,
      'Annual Income (k$)': meanInc,
      'Spending Score (1-100)': meanSpend,
    });
  }
  return result;
}

/**
 * Deterministic ordering of clusters by (Annual Income centroid, Spending Score centroid)
 * so cluster numbering stays stable between runs.
 */
function canonicalizeKMeansOrder(
  labels: number[],
  centroidsScaled: number[][],
  records: PreprocessedRecord[],
  k: number
): { labels: number[]; centroidsScaled: number[][] } {
  const origMeans = computeClusterOriginalMeans(records, labels, k);
  const order = Array.from({ length: k }, (_, c) => c).sort((a, b) => {
    const incDiff = origMeans[a]['Annual Income (k$)'] - origMeans[b]['Annual Income (k$)'];
    if (Math.abs(incDiff) > 1e-6) return incDiff;
    return origMeans[a]['Spending Score (1-100)'] - origMeans[b]['Spending Score (1-100)'];
  });

  const remap = new Array(k).fill(0);
  order.forEach((oldIdx, newIdx) => {
    remap[oldIdx] = newIdx;
  });

  return {
    labels: labels.map((l) => remap[l]),
    centroidsScaled: order.map((oldIdx) => centroidsScaled[oldIdx]),
  };
}

export function runKMeansWithTrace(
  matrix: number[][],
  records: PreprocessedRecord[],
  k: number,
  options?: { nInit?: number; maxIter?: number; tol?: number; seed?: number }
): { result: KMeansResult; trace: KMeansIterationTrace[] } {
  const nInit = options?.nInit ?? 10;
  const maxIter = options?.maxIter ?? 300;
  const tol = options?.tol ?? 1e-4;
  const seed = options?.seed ?? 42;

  let bestRun: ReturnType<typeof runSingleKMeans> | null = null;
  for (let r = 0; r < nInit; r++) {
    const rng = createRng(seed + r * 7919);
    const run = runSingleKMeans(matrix, k, maxIter, tol, rng, true);
    if (!bestRun || run.wcss < bestRun.wcss) {
      bestRun = run;
    }
  }

  // Apply canonical cluster ordering consistently across final result & all trace steps
  const origMeans = computeClusterOriginalMeans(records, bestRun!.labels, k);
  const order = Array.from({ length: k }, (_, c) => c).sort((a, b) => {
    const incDiff = origMeans[a]['Annual Income (k$)'] - origMeans[b]['Annual Income (k$)'];
    if (Math.abs(incDiff) > 1e-6) return incDiff;
    return origMeans[a]['Spending Score (1-100)'] - origMeans[b]['Spending Score (1-100)'];
  });
  const remap = new Array(k).fill(0);
  order.forEach((oldIdx, newIdx) => {
    remap[oldIdx] = newIdx;
  });

  const orderedLabels = bestRun!.labels.map((l) => remap[l]);
  const orderedCentroids = order.map((oldIdx) => bestRun!.centroids[oldIdx]);
  const trace = bestRun!.trace.map((step) => ({
    iteration: step.iteration,
    wcss: step.wcss,
    labels: step.labels.map((l) => remap[l]),
    centroidsScaled: order.map((oldIdx) => step.centroidsScaled[oldIdx]),
  }));

  return {
    result: {
      k,
      labels: orderedLabels,
      centroidsScaled: orderedCentroids,
      centroidsOriginal: computeClusterOriginalMeans(records, orderedLabels, k),
      wcss: bestRun!.wcss,
      iterations: bestRun!.iterations,
      clusterSizes: computeClusterSizes(orderedLabels, k),
    },
    trace,
  };
}

export function runKMeans(
  matrix: number[][],
  records: PreprocessedRecord[],
  k: number,
  options?: { nInit?: number; maxIter?: number; tol?: number; seed?: number }
): KMeansResult {
  const nInit = options?.nInit ?? 10;
  const maxIter = options?.maxIter ?? 300;
  const tol = options?.tol ?? 1e-4;
  const seed = options?.seed ?? 42;

  let bestRun: { labels: number[]; centroids: number[][]; wcss: number; iterations: number } | null =
    null;

  for (let r = 0; r < nInit; r++) {
    const rng = createRng(seed + r * 7919);
    const run = runSingleKMeans(matrix, k, maxIter, tol, rng);
    if (!bestRun || run.wcss < bestRun.wcss) {
      bestRun = run;
    }
  }

  const ordered = canonicalizeKMeansOrder(bestRun!.labels, bestRun!.centroids, records, k);
  const centroidsOriginal = computeClusterOriginalMeans(records, ordered.labels, k);
  const clusterSizes = computeClusterSizes(ordered.labels, k);

  return {
    k,
    labels: ordered.labels,
    centroidsScaled: ordered.centroidsScaled,
    centroidsOriginal,
    wcss: bestRun!.wcss,
    iterations: bestRun!.iterations,
    clusterSizes,
  };
}

export function runKMeansSweep(
  matrix: number[][],
  records: PreprocessedRecord[],
  maxK: number
): { sweep: KMeansSweepPoint[]; suggestedK: number; modelsByK: Map<number, KMeansResult> } {
  const sweep: KMeansSweepPoint[] = [];
  const modelsByK = new Map<number, KMeansResult>();
  let suggestedK = Math.min(2, maxK);
  let bestSilhouette = -Infinity;

  for (let k = 1; k <= maxK; k++) {
    const res = runKMeans(matrix, records, k);
    modelsByK.set(k, res);
    if (k === 1) {
      sweep.push({ k, wcss: res.wcss, silhouette: null });
    } else {
      const sil = computeSilhouetteScore(matrix, res.labels);
      sweep.push({ k, wcss: res.wcss, silhouette: sil });
      if (sil > bestSilhouette) {
        bestSilhouette = sil;
        suggestedK = k;
      }
    }
  }

  return { sweep, suggestedK, modelsByK };
}

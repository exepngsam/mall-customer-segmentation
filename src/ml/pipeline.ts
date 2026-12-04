import {
  ClusteringPipelineResult,
  DistanceMetric,
  HierarchicalLinkage,
  PreprocessedData,
} from './types';
import { runHierarchicalClustering } from './hierarchical';
import { runKMeansSweep } from './kmeans';
import {
  alignClusterLabels,
  computeAdjustedRandIndex,
  countDistinctVectors,
  evaluateClustering,
} from './metrics';

export interface PipelineRunParams {
  cacheKey: string;
  preprocessed: PreprocessedData;
  requestedK: number | null; // null => auto-select highest silhouette
  linkage: HierarchicalLinkage;
  metric: DistanceMetric;
}

export function runClusteringPipeline(params: PipelineRunParams): ClusteringPipelineResult {
  const { cacheKey, preprocessed, requestedK, linkage, metric } = params;

  if (!preprocessed.ok || preprocessed.matrix.length < 10) {
    return {
      ok: false,
      error: preprocessed.error ?? 'At least 10 valid rows are required to run clustering.',
      cacheKey,
      maxK: 2,
      suggestedK: 2,
      sweep: [],
      kmeans: {
        k: 2,
        labels: [],
        centroidsScaled: [],
        centroidsOriginal: [],
        wcss: 0,
        iterations: 0,
        clusterSizes: [],
      },
      hierarchical: {
        k: 2,
        linkage,
        metric,
        labels: [],
        clusterMeansOriginal: [],
        clusterSizes: [],
        dendrogram: { id: 0, height: 0, size: 0, leafIndices: [] },
        cutHeight: 0,
      },
      kmeansMetrics: {
        algorithm: 'kmeans',
        k: 2,
        silhouette: 0,
        daviesBouldin: 0,
        calinskiHarabasz: 0,
        clusterSizes: [],
      },
      hierarchicalMetrics: {
        algorithm: 'hierarchical',
        k: 2,
        silhouette: 0,
        daviesBouldin: 0,
        calinskiHarabasz: 0,
        clusterSizes: [],
      },
      adjustedRandIndex: 0,
      alignmentMap: [],
    };
  }

  const distinctRows = countDistinctVectors(preprocessed.matrix);
  const maxK = Math.min(10, distinctRows - 1);
  if (maxK < 2) {
    return {
      ok: false,
      error: `Only ${distinctRows} distinct feature point(s) exist after preprocessing; at least 3 distinct points are required for k >= 2.`,
      cacheKey,
      maxK: 2,
      suggestedK: 2,
      sweep: [],
      kmeans: {
        k: 2,
        labels: [],
        centroidsScaled: [],
        centroidsOriginal: [],
        wcss: 0,
        iterations: 0,
        clusterSizes: [],
      },
      hierarchical: {
        k: 2,
        linkage,
        metric,
        labels: [],
        clusterMeansOriginal: [],
        clusterSizes: [],
        dendrogram: { id: 0, height: 0, size: 0, leafIndices: [] },
        cutHeight: 0,
      },
      kmeansMetrics: {
        algorithm: 'kmeans',
        k: 2,
        silhouette: 0,
        daviesBouldin: 0,
        calinskiHarabasz: 0,
        clusterSizes: [],
      },
      hierarchicalMetrics: {
        algorithm: 'hierarchical',
        k: 2,
        silhouette: 0,
        daviesBouldin: 0,
        calinskiHarabasz: 0,
        clusterSizes: [],
      },
      adjustedRandIndex: 0,
      alignmentMap: [],
    };
  }

  const { sweep, suggestedK, modelsByK } = runKMeansSweep(
    preprocessed.matrix,
    preprocessed.records,
    maxK
  );

  const chosenK =
    requestedK !== null && requestedK >= 2 && requestedK <= maxK ? requestedK : suggestedK;
  const kmeans = modelsByK.get(chosenK)!;

  let hierarchical;
  try {
    hierarchical = runHierarchicalClustering(
      preprocessed.matrix,
      preprocessed.records,
      chosenK,
      linkage,
      metric
    );
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Hierarchical clustering failed.',
      cacheKey,
      maxK,
      suggestedK,
      sweep,
      kmeans,
      hierarchical: {
        k: chosenK,
        linkage,
        metric,
        labels: [],
        clusterMeansOriginal: [],
        clusterSizes: [],
        dendrogram: { id: 0, height: 0, size: 0, leafIndices: [] },
        cutHeight: 0,
      },
      kmeansMetrics: evaluateClustering('kmeans', preprocessed.matrix, kmeans.labels, chosenK),
      hierarchicalMetrics: {
        algorithm: 'hierarchical',
        k: chosenK,
        silhouette: 0,
        daviesBouldin: 0,
        calinskiHarabasz: 0,
        clusterSizes: [],
      },
      adjustedRandIndex: 0,
      alignmentMap: [],
    };
  }

  // Align Hierarchical cluster IDs to K-Means cluster IDs by greatest overlap
  const { alignedLabels, map: alignmentMap } = alignClusterLabels(
    kmeans.labels,
    hierarchical.labels,
    chosenK
  );

  // Recompute hierarchical cluster means & sizes in aligned cluster ID order
  const alignedMeans: Record<string, number>[] = new Array(chosenK);
  const alignedSizes = new Array(chosenK).fill(0);
  for (let oldId = 0; oldId < chosenK; oldId++) {
    const newId = alignmentMap[oldId];
    alignedMeans[newId] = hierarchical.clusterMeansOriginal[oldId];
    alignedSizes[newId] = hierarchical.clusterSizes[oldId];
  }

  const alignedHierarchical = {
    ...hierarchical,
    labels: alignedLabels,
    clusterMeansOriginal: alignedMeans,
    clusterSizes: alignedSizes,
  };

  const kmeansMetrics = evaluateClustering('kmeans', preprocessed.matrix, kmeans.labels, chosenK);
  const hierarchicalMetrics = evaluateClustering(
    'hierarchical',
    preprocessed.matrix,
    alignedLabels,
    chosenK
  );
  const adjustedRandIndex = computeAdjustedRandIndex(kmeans.labels, alignedLabels);

  return {
    ok: true,
    cacheKey,
    maxK,
    suggestedK,
    sweep,
    kmeans,
    hierarchical: alignedHierarchical,
    kmeansMetrics,
    hierarchicalMetrics,
    adjustedRandIndex,
    alignmentMap,
  };
}

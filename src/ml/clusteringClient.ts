import {
  ClusteringPipelineResult,
  DistanceMetric,
  HierarchicalLinkage,
  PreprocessedData,
  PreprocessingConfig,
} from './types';
import { runClusteringPipeline } from './pipeline';
import type { WorkerRequest, WorkerResponse } from '../workers/clustering.worker';

export function buildClusteringCacheKey(options: {
  datasetHash: string;
  preprocessing: PreprocessingConfig;
  requestedK: number | null;
  linkage: HierarchicalLinkage;
  metric: DistanceMetric;
}): string {
  const { datasetHash, preprocessing, requestedK, linkage, metric } = options;
  return JSON.stringify({
    datasetHash,
    features: [...preprocessing.selectedFeatures].sort(),
    scaling: preprocessing.scaling,
    encoding: preprocessing.genderEncoding,
    missing: preprocessing.missingStrategy,
    dedup: preprocessing.removeExactDuplicates,
    outliers: preprocessing.outlierStrategy,
    requestedK,
    linkage,
    metric,
  });
}

const clientCache = new Map<string, ClusteringPipelineResult>();

export class ClusteringClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private pending = new Map<
    number,
    { resolve: (res: ClusteringPipelineResult) => void; reject: (err: Error) => void }
  >();

  private ensureWorker(): Worker | null {
    if (typeof Worker === 'undefined') return null;
    if (!this.worker) {
      this.worker = new Worker(new URL('../workers/clustering.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const { requestId, result } = event.data;
        const entry = this.pending.get(requestId);
        if (entry) {
          this.pending.delete(requestId);
          clientCache.set(result.cacheKey, result);
          entry.resolve(result);
        }
      };
      this.worker.onerror = (err) => {
        for (const entry of this.pending.values()) {
          entry.reject(new Error(err.message || 'Clustering worker failed'));
        }
        this.pending.clear();
      };
    }
    return this.worker;
  }

  async run(options: {
    datasetHash: string;
    preprocessing: PreprocessingConfig;
    preprocessed: PreprocessedData;
    requestedK: number | null;
    linkage: HierarchicalLinkage;
    metric: DistanceMetric;
  }): Promise<ClusteringPipelineResult> {
    const cacheKey = buildClusteringCacheKey({
      datasetHash: options.datasetHash,
      preprocessing: options.preprocessing,
      requestedK: options.requestedK,
      linkage: options.linkage,
      metric: options.metric,
    });

    const cached = clientCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const params = {
      cacheKey,
      preprocessed: options.preprocessed,
      requestedK: options.requestedK,
      linkage: options.linkage,
      metric: options.metric,
    };

    const worker = this.ensureWorker();
    if (!worker) {
      const syncResult = runClusteringPipeline(params);
      clientCache.set(cacheKey, syncResult);
      return syncResult;
    }

    return new Promise((resolve, reject) => {
      const requestId = this.nextRequestId++;
      this.pending.set(requestId, { resolve, reject });
      const msg: WorkerRequest = { requestId, params };
      worker.postMessage(msg);
    });
  }

  dispose() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    for (const entry of this.pending.values()) {
      entry.reject(new Error('Worker disposed'));
    }
    this.pending.clear();
  }
}

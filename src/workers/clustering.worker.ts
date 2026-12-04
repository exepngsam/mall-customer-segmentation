import { runClusteringPipeline, PipelineRunParams } from '../ml/pipeline';
import { ClusteringPipelineResult } from '../ml/types';

export interface WorkerRequest {
  requestId: number;
  params: PipelineRunParams;
}

export interface WorkerResponse {
  requestId: number;
  result: ClusteringPipelineResult;
}

const cache = new Map<string, ClusteringPipelineResult>();

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { requestId, params } = event.data;
  const cached = cache.get(params.cacheKey);
  if (cached) {
    const resp: WorkerResponse = { requestId, result: cached };
    self.postMessage(resp);
    return;
  }

  const result = runClusteringPipeline(params);
  cache.set(params.cacheKey, result);
  const resp: WorkerResponse = { requestId, result };
  self.postMessage(resp);
};

import { describe, expect, it } from 'vitest';
import { parseCsvText } from '../csvLoader';
import { buildProcessedExportCsv, preprocessDataset } from '../preprocessing';
import { runClusteringPipeline } from '../pipeline';
import { generateSampleCsvString } from '../sampleData';
import { buildSegmentProfiles, buildSegmentRecommendations } from '../interpretation';
import { DEFAULT_PREPROCESSING_CONFIG } from '../types';

describe('processed CSV export and segment recommendations', () => {
  it('prepends sample warning in exported CSV only when sample mode is active', () => {
    const csv = generateSampleCsvString(2025);
    const parsed = parseCsvText(csv, { fileName: 'sample.csv', isSample: true });
    const prep = preprocessDataset(parsed.rows!, DEFAULT_PREPROCESSING_CONFIG);
    const pipe = runClusteringPipeline({
      cacheKey: 'exp',
      preprocessed: prep,
      requestedK: 5,
      linkage: 'ward',
      metric: 'euclidean',
    });

    const sampleExport = buildProcessedExportCsv(prep, {
      isSample: true,
      kmeansLabels: pipe.kmeans.labels,
      hierarchicalLabels: pipe.hierarchical.labels,
    });
    expect(sampleExport.split('\n')[0]).toContain('SAMPLE DATA - not real findings');
    expect(sampleExport).toContain('Cluster_KMeans');
    expect(sampleExport).toContain('Cluster_Hierarchical');

    const realExport = buildProcessedExportCsv(prep, {
      isSample: false,
      kmeansLabels: pipe.kmeans.labels,
      hierarchicalLabels: pipe.hierarchical.labels,
    });
    expect(realExport.split('\n')[0]).not.toContain('SAMPLE DATA');
  });

  it('produces hypothesis-framed recommendations with evidence, KPI, and experiment without false claims', () => {
    const csv = generateSampleCsvString(2025);
    const parsed = parseCsvText(csv, { fileName: 'sample.csv', isSample: true });
    const prep = preprocessDataset(parsed.rows!, DEFAULT_PREPROCESSING_CONFIG);
    const pipe = runClusteringPipeline({
      cacheKey: 'rec',
      preprocessed: prep,
      requestedK: null,
      linkage: 'ward',
      metric: 'euclidean',
    });

    const profiles = buildSegmentProfiles(prep.records, pipe.kmeans.labels, pipe.kmeans.k, 'K-Means');
    const recs = buildSegmentRecommendations(profiles);
    expect(recs).toHaveLength(pipe.kmeans.k);

    for (const r of recs) {
      expect(r.hypothesisAction.toLowerCase()).toContain('hypothesis');
      expect(r.evidence).toContain('mean income');
      expect(r.kpi.length).toBeGreaterThan(10);
      expect(r.experiment.length).toBeGreaterThan(10);
      expect(r.hypothesisAction.toLowerCase()).not.toContain('lifetime value');
      expect(r.hypothesisAction.toLowerCase()).not.toContain('proven');
    }
  });
});

import { describe, expect, it } from 'vitest';
import fixture from './sklearnFixture.json';
import {
  computeAdjustedRandIndex,
  computeCalinskiHarabaszScore,
  computeDaviesBouldinScore,
  computeSilhouetteScore,
} from '../metrics';
import { computeLinkageTree, extractClustersAtK, HIERARCHICAL_MAX_ROWS } from '../hierarchical';
import { runClusteringPipeline } from '../pipeline';
import { preprocessDataset } from '../preprocessing';
import { generateSampleCsvString } from '../sampleData';
import { parseCsvText } from '../csvLoader';
import { buildSegmentProfiles } from '../interpretation';
import { DEFAULT_PREPROCESSING_CONFIG, PreprocessedRecord } from '../types';

function makeFakeRecords(count: number): PreprocessedRecord[] {
  return Array.from({ length: count }, (_, i) => ({
    rowIndex: i + 1,
    CustomerID: i + 1,
    Gender: i % 2 === 0 ? 'Female' : 'Male',
    Age: 30,
    'Annual Income (k$)': 50,
    'Spending Score (1-100)': 50,
    vector: [],
  }));
}

describe('clustering engine and scikit-learn parity', () => {
  it('matches scikit-learn Ward linkage, merge heights, and all internal metrics on clean fixture', () => {
    const X = fixture.scaled_2d;
    const tree = computeLinkageTree(X, 'ward', 'euclidean');
    const mergeHeights = tree.merges.map((m) => m.height);

    expect(mergeHeights).toHaveLength(fixture.ward_merge_heights.length);
    for (let i = 0; i < mergeHeights.length; i++) {
      expect(mergeHeights[i]).toBeCloseTo(fixture.ward_merge_heights[i], 10);
    }

    const { labels } = extractClustersAtK(tree, X.length, 3);
    expect(computeAdjustedRandIndex(labels, fixture.ward_labels)).toBeCloseTo(1.0, 10);
    expect(computeSilhouetteScore(X, labels)).toBeCloseTo(fixture.ward_silhouette, 10);
    expect(computeDaviesBouldinScore(X, labels)).toBeCloseTo(fixture.ward_davies_bouldin, 10);
    expect(computeCalinskiHarabaszScore(X, labels)).toBeCloseTo(
      fixture.ward_calinski_harabasz,
      10
    );
  });

  it('matches scikit-learn metrics, Ward labels, and non-trivial ARI on overlapping fixture', () => {
    const ov = fixture.overlapping;
    const X = ov.scaled_2d;
    const tree = computeLinkageTree(X, 'ward', 'euclidean');
    const { labels: wardLabels } = extractClustersAtK(tree, X.length, 4);

    expect(computeAdjustedRandIndex(wardLabels, ov.ward_labels)).toBeCloseTo(1.0, 10);
    expect(computeSilhouetteScore(X, wardLabels)).toBeCloseTo(ov.ward_sil, 10);
    expect(computeDaviesBouldinScore(X, wardLabels)).toBeCloseTo(ov.ward_db, 10);
    expect(computeCalinskiHarabaszScore(X, wardLabels)).toBeCloseTo(ov.ward_ch, 10);
    expect(computeAdjustedRandIndex(ov.km_labels, wardLabels)).toBeCloseTo(
      ov.ari_km_vs_ward,
      10
    );
  });

  it('enforces Ward-Euclidean rule and 5,000-row hierarchical cap', () => {
    expect(() =>
      computeLinkageTree(
        [
          [0, 0],
          [1, 1],
        ],
        'ward',
        'manhattan'
      )
    ).toThrow(/Euclidean distance only/);

    const oversized = Array.from({ length: HIERARCHICAL_MAX_ROWS + 1 }, (_, i) => [i, i]);
    expect(() => computeLinkageTree(oversized, 'complete', 'euclidean')).toThrow(/5,000/);
  });

  it('runs full pipeline deterministically on sample data and aligns cluster IDs', () => {
    const csv = generateSampleCsvString(2025);
    const parsed = parseCsvText(csv, { fileName: 'sample.csv', isSample: true });
    expect(parsed.ok).toBe(true);

    const prep = preprocessDataset(parsed.rows!, DEFAULT_PREPROCESSING_CONFIG);
    expect(prep.ok).toBe(true);

    const result1 = runClusteringPipeline({
      cacheKey: 'k1',
      preprocessed: prep,
      requestedK: null,
      linkage: 'ward',
      metric: 'euclidean',
    });
    const result2 = runClusteringPipeline({
      cacheKey: 'k1',
      preprocessed: prep,
      requestedK: null,
      linkage: 'ward',
      metric: 'euclidean',
    });

    expect(result1.ok).toBe(true);
    expect(result1.kmeans.labels).toEqual(result2.kmeans.labels);
    expect(result1.hierarchical.labels).toEqual(result2.hierarchical.labels);
    expect(result1.suggestedK).toBeGreaterThanOrEqual(2);
    expect(result1.adjustedRandIndex).toBeGreaterThan(0.5);

    const profiles = buildSegmentProfiles(
      prep.records,
      result1.kmeans.labels,
      result1.kmeans.k,
      'K-Means'
    );
    expect(profiles).toHaveLength(result1.kmeans.k);
    const totalShare = profiles.reduce((s, p) => s + p.sharePct, 0);
    expect(totalShare).toBeCloseTo(100, 6);
  });

  it('disambiguates identical Income/Spending segment names using Age level', () => {
    const records: PreprocessedRecord[] = makeFakeRecords(6).map((r, i) => ({
      ...r,
      Age: i < 3 ? 20 : 60,
      'Annual Income (k$)': i % 3 === 0 ? 49 : i % 3 === 1 ? 51 : 50,
      'Spending Score (1-100)': 50,
    }));

    const profiles = buildSegmentProfiles(records, [0, 0, 0, 1, 1, 1], 2, 'K-Means');
    expect(profiles[0].ruleName).not.toBe(profiles[1].ruleName);
    expect(profiles[0].ruleName).toContain('Younger cohort');
    expect(profiles[1].ruleName).toContain('Older cohort');
  });
});

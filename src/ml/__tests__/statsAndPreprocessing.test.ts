import { describe, expect, it } from 'vitest';
import fixture from './sklearnFixture.json';
import { computeCorrelationMatrix, computeDescriptiveStats, computeModes, quantileLinear } from '../stats';
import { preprocessDataset } from '../preprocessing';
import { DEFAULT_PREPROCESSING_CONFIG, PreprocessedRecord, RawRow } from '../types';

function makeRawRowsFromFixture(): RawRow[] {
  return fixture.raw.map((row, idx) => ({
    rowIndex: idx + 1,
    CustomerID: String(idx + 1),
    Gender: idx % 2 === 0 ? 'Female' : 'Male',
    Age: String(row[0]),
    'Annual Income (k$)': String(row[1]),
    'Spending Score (1-100)': String(row[2]),
  }));
}

describe('statistics and preprocessing parity', () => {
  it('computes linear quartiles and Pearson correlations matching numpy', () => {
    const incomes = fixture.raw.map((r) => r[1]).sort((a, b) => a - b);
    expect(quantileLinear(incomes, 0.25)).toBeCloseTo(fixture.q1_income, 10);
    expect(quantileLinear(incomes, 0.75)).toBeCloseTo(fixture.q3_income, 10);

    const records: PreprocessedRecord[] = fixture.raw.map((r, i) => ({
      rowIndex: i + 1,
      CustomerID: i + 1,
      Gender: i % 2 === 0 ? 'Female' : 'Male',
      Age: r[0],
      'Annual Income (k$)': r[1],
      'Spending Score (1-100)': r[2],
      vector: [],
    }));

    const corr = computeCorrelationMatrix(records);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        expect(corr.matrix[i][j]).toBeCloseTo(fixture.corr_matrix_3d[i][j], 10);
      }
    }

    const stats = computeDescriptiveStats(records);
    expect(stats[0].sampleVariance).toBeCloseTo(stats[0].sampleStd ** 2, 10);
  });

  it('handles repeated vs unique modes accurately', () => {
    expect(computeModes([1, 2, 3, 4])).toEqual({ modes: [], hasRepeatedMode: false });
    expect(computeModes([10, 20, 20, 30, 30, 40])).toEqual({
      modes: [20, 30],
      hasRepeatedMode: true,
    });
  });

  it('matches scikit-learn StandardScaler (ddof=0) without mutating raw input', () => {
    const rawRows = makeRawRowsFromFixture();
    const rawSnapshot = JSON.stringify(rawRows);

    const res = preprocessDataset(rawRows, DEFAULT_PREPROCESSING_CONFIG);
    expect(res.ok).toBe(true);
    expect(JSON.stringify(rawRows)).toBe(rawSnapshot);

    expect(res.means[0]).toBeCloseTo(fixture.scaler_mean[0], 10);
    expect(res.means[1]).toBeCloseTo(fixture.scaler_mean[1], 10);
    expect(res.scales[0]).toBeCloseTo(fixture.scaler_scale[0], 10);
    expect(res.scales[1]).toBeCloseTo(fixture.scaler_scale[1], 10);

    for (let i = 0; i < res.matrix.length; i++) {
      expect(res.matrix[i][0]).toBeCloseTo(fixture.scaled_2d[i][0], 10);
      expect(res.matrix[i][1]).toBeCloseTo(fixture.scaled_2d[i][1], 10);
    }
  });

  it('warns on Gender encoding and rejects constant features', () => {
    const rawRows = makeRawRowsFromFixture();
    const encoded = preprocessDataset(rawRows, {
      ...DEFAULT_PREPROCESSING_CONFIG,
      genderEncoding: 'onehot',
    });
    expect(encoded.ok).toBe(true);
    expect(encoded.warnings.length).toBeGreaterThan(0);
    expect(encoded.featureNames).toContain('Gender_Female');

    const constantRows: RawRow[] = rawRows.map((r) => ({ ...r, Age: '30' }));
    const constRes = preprocessDataset(constantRows, {
      ...DEFAULT_PREPROCESSING_CONFIG,
      selectedFeatures: ['Age', 'Annual Income (k$)'],
    });
    expect(constRes.ok).toBe(false);
    expect(constRes.error).toContain('constant');
  });
});

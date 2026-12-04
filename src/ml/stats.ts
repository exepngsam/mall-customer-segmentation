import {
  AgeBandGenderCount,
  CorrelationMatrix,
  CorrelationPair,
  DescriptiveStats,
  GenderNumericalSummary,
  NUMERICAL_FEATURES,
  NumericalFeature,
  PreprocessedRecord,
} from './types';

/**
 * Linear interpolation quantile (matches numpy.percentile / pandas quantile default).
 */
export function quantileLinear(sortedValues: number[], q: number): number {
  if (sortedValues.length === 0) return NaN;
  if (sortedValues.length === 1) return sortedValues[0];
  const pos = (sortedValues.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const frac = pos - lo;
  return sortedValues[lo] + frac * (sortedValues[hi] - sortedValues[lo]);
}

export function computeMean(values: number[]): number {
  if (values.length === 0) return NaN;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
  }
  return sum / values.length;
}

export function computeVariance(values: number[], ddof: 0 | 1): number {
  if (values.length <= ddof) return 0;
  const mean = computeMean(values);
  let sq = 0;
  for (let i = 0; i < values.length; i++) {
    const d = values[i] - mean;
    sq += d * d;
  }
  return sq / (values.length - ddof);
}

export function computeStd(values: number[], ddof: 0 | 1): number {
  return Math.sqrt(computeVariance(values, ddof));
}

export function computeModes(values: number[]): { modes: number[]; hasRepeatedMode: boolean } {
  if (values.length === 0) return { modes: [], hasRepeatedMode: false };
  const freq = new Map<number, number>();
  let maxFreq = 0;
  for (const v of values) {
    const count = (freq.get(v) ?? 0) + 1;
    freq.set(v, count);
    if (count > maxFreq) maxFreq = count;
  }
  if (maxFreq <= 1) {
    return { modes: [], hasRepeatedMode: false };
  }
  const modes = Array.from(freq.entries())
    .filter(([, count]) => count === maxFreq)
    .map(([val]) => val)
    .sort((a, b) => a - b);
  return { modes, hasRepeatedMode: true };
}

export function computeDescriptiveStats(
  records: PreprocessedRecord[],
  features: NumericalFeature[] = NUMERICAL_FEATURES
): DescriptiveStats[] {
  return features.map((feature) => {
    const values = records.map((r) => r[feature]);
    const sorted = [...values].sort((a, b) => a - b);
    const mean = computeMean(values);
    const median = quantileLinear(sorted, 0.5);
    const { modes, hasRepeatedMode } = computeModes(values);
    const sampleVariance = computeVariance(values, 1);
    const sampleStd = Math.sqrt(sampleVariance);
    const q1 = quantileLinear(sorted, 0.25);
    const q3 = quantileLinear(sorted, 0.75);
    return {
      feature,
      count: values.length,
      mean,
      median,
      modes,
      hasRepeatedMode,
      sampleStd,
      sampleVariance,
      min: sorted[0] ?? 0,
      max: sorted[sorted.length - 1] ?? 0,
      q1,
      q3,
      iqr: q3 - q1,
    };
  });
}

export function computePearsonR(x: number[], y: number[]): number {
  if (x.length !== y.length || x.length < 2) return 0;
  const mx = computeMean(x);
  const my = computeMean(y);
  let num = 0;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    num += dx * dy;
    sx += dx * dx;
    sy += dy * dy;
  }
  const denom = Math.sqrt(sx * sy);
  if (denom === 0) return 0;
  return Math.max(-1, Math.min(1, num / denom));
}

export function computeCorrelationMatrix(records: PreprocessedRecord[]): CorrelationMatrix {
  const features = NUMERICAL_FEATURES;
  const cols = features.map((f) => records.map((r) => r[f]));
  const matrix: number[][] = features.map((_, i) =>
    features.map((_, j) => (i === j ? 1 : computePearsonR(cols[i], cols[j])))
  );

  const pairs: CorrelationPair[] = [];
  for (let i = 0; i < features.length; i++) {
    for (let j = i + 1; j < features.length; j++) {
      const r = matrix[i][j];
      pairs.push({
        a: features[i],
        b: features[j],
        r,
        highMulticollinearity: Math.abs(r) >= 0.7,
      });
    }
  }

  return { features, matrix, pairs };
}

export function computeGenderBreakdown(records: PreprocessedRecord[]): GenderNumericalSummary[] {
  const genders: Array<'Female' | 'Male'> = ['Female', 'Male'];
  return genders.map((gender) => {
    const sub = records.filter((r) => r.Gender === gender);
    const stats = {} as GenderNumericalSummary['stats'];

    for (const f of NUMERICAL_FEATURES) {
      const vals = sub.map((r) => r[f]);
      const sorted = [...vals].sort((a, b) => a - b);
      stats[f] = {
        mean: vals.length ? computeMean(vals) : 0,
        median: vals.length ? quantileLinear(sorted, 0.5) : 0,
        sampleStd: vals.length > 1 ? computeStd(vals, 1) : 0,
        min: sorted[0] ?? 0,
        max: sorted[sorted.length - 1] ?? 0,
        q1: vals.length ? quantileLinear(sorted, 0.25) : 0,
        q3: vals.length ? quantileLinear(sorted, 0.75) : 0,
      };
    }

    return {
      gender,
      count: sub.length,
      stats,
    };
  });
}

export function computeAgeBandGenderCounts(records: PreprocessedRecord[]): AgeBandGenderCount[] {
  const bands: Array<{ label: string; test: (age: number) => boolean }> = [
    { label: '18–25', test: (a) => a >= 18 && a <= 25 },
    { label: '26–35', test: (a) => a >= 26 && a <= 35 },
    { label: '36–45', test: (a) => a >= 36 && a <= 45 },
    { label: '46–55', test: (a) => a >= 46 && a <= 55 },
    { label: '56+', test: (a) => a >= 56 },
  ];

  const hasUnder18 = records.some((r) => r.Age < 18);
  if (hasUnder18) {
    bands.unshift({ label: '<18', test: (a) => a < 18 });
  }

  return bands.map((b) => {
    let Female = 0;
    let Male = 0;
    for (const r of records) {
      if (b.test(r.Age)) {
        if (r.Gender === 'Female') Female++;
        else Male++;
      }
    }
    return { band: b.label, Female, Male, total: Female + Male };
  });
}

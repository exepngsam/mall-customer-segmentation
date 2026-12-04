import {
  FeatureSummaryStat,
  NUMERICAL_FEATURES,
  NumericalFeature,
  PreprocessedData,
  PreprocessedRecord,
  PreprocessingConfig,
  RawRow,
} from './types';
import { normalizeGender, validateNumericCell } from './quality';
import { computeMean, computeStd, quantileLinear } from './stats';

interface WorkingRow {
  rowIndex: number;
  CustomerID: number | null;
  Gender: 'Female' | 'Male' | null;
  Age: number | null;
  'Annual Income (k$)': number | null;
  'Spending Score (1-100)': number | null;
}

function summarizeColumns(
  featureNames: string[],
  vectors: number[][]
): FeatureSummaryStat[] {
  return featureNames.map((feature, colIdx) => {
    const vals = vectors.map((v) => v[colIdx]);
    if (vals.length === 0) {
      return { feature, min: 0, max: 0, mean: 0, stdPop: 0, stdSample: 0 };
    }
    let min = Infinity;
    let max = -Infinity;
    for (const v of vals) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return {
      feature,
      min,
      max,
      mean: computeMean(vals),
      stdPop: computeStd(vals, 0),
      stdSample: computeStd(vals, 1),
    };
  });
}

export function preprocessDataset(
  rawRows: RawRow[],
  config: PreprocessingConfig
): PreprocessedData {
  const warnings: string[] = [];

  if (config.selectedFeatures.length < 2) {
    return {
      ok: false,
      error: 'At least two numerical features must be selected for clustering.',
      nextStep: 'Select at least two features from Age, Annual Income (k$), and Spending Score (1-100).',
      records: [],
      featureNames: [],
      matrix: [],
      means: [],
      scales: [],
      beforeSummary: { rowCount: rawRows.length, columnCount: 5, features: [] },
      afterSummary: { rowCount: 0, columnCount: 0, features: [] },
      warnings,
    };
  }

  // Step 1: Optionally remove exact duplicates on raw records
  let deduplicatedRaw = rawRows;
  if (config.removeExactDuplicates) {
    const seen = new Set<string>();
    deduplicatedRaw = [];
    for (const r of rawRows) {
      const sig = [
        r.CustomerID.trim(),
        r.Gender.trim(),
        r.Age.trim(),
        r['Annual Income (k$)'].trim(),
        r['Spending Score (1-100)'].trim(),
      ].join('||');
      if (!seen.has(sig)) {
        seen.add(sig);
        deduplicatedRaw.push(r);
      }
    }
  }

  // Step 2: Parse & treat invalid values as missing
  const working: WorkingRow[] = deduplicatedRaw.map((r) => {
    const idVal = validateNumericCell('CustomerID', r.CustomerID).value;
    const gVal = normalizeGender(r.Gender).canonical;
    const ageVal = validateNumericCell('Age', r.Age).value;
    const incVal = validateNumericCell('Annual Income (k$)', r['Annual Income (k$)']).value;
    const spendVal = validateNumericCell('Spending Score (1-100)', r['Spending Score (1-100)']).value;
    return {
      rowIndex: r.rowIndex,
      CustomerID: idVal,
      Gender: gVal,
      Age: ageVal,
      'Annual Income (k$)': incVal,
      'Spending Score (1-100)': spendVal,
    };
  });

  // Compute imputation values (median for numeric, mode for Gender)
  const numericMedians = {} as Record<NumericalFeature, number>;
  for (const f of NUMERICAL_FEATURES) {
    const valid = working
      .map((w) => w[f])
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b);
    numericMedians[f] = valid.length > 0 ? quantileLinear(valid, 0.5) : 0;
  }

  let femaleCount = 0;
  let maleCount = 0;
  for (const w of working) {
    if (w.Gender === 'Female') femaleCount++;
    else if (w.Gender === 'Male') maleCount++;
  }
  const genderMode: 'Female' | 'Male' = femaleCount >= maleCount ? 'Female' : 'Male';

  // Step 3: Apply missing strategy (drop vs impute)
  let cleanRows: Array<{
    rowIndex: number;
    CustomerID: number | null;
    Gender: 'Female' | 'Male';
    Age: number;
    'Annual Income (k$)': number;
    'Spending Score (1-100)': number;
  }> = [];

  for (const w of working) {
    const hasMissing =
      w.Gender === null ||
      w.Age === null ||
      w['Annual Income (k$)'] === null ||
      w['Spending Score (1-100)'] === null;

    if (hasMissing && config.missingStrategy === 'drop') {
      continue;
    }

    cleanRows.push({
      rowIndex: w.rowIndex,
      CustomerID: w.CustomerID,
      Gender: w.Gender ?? genderMode,
      Age: w.Age ?? numericMedians.Age,
      'Annual Income (k$)': w['Annual Income (k$)'] ?? numericMedians['Annual Income (k$)'],
      'Spending Score (1-100)':
        w['Spending Score (1-100)'] ?? numericMedians['Spending Score (1-100)'],
    });
  }

  // Compute "before" summary on clean unscaled rows (over all 3 numerical features + selected)
  const beforeRawVectors = cleanRows.map((r) =>
    NUMERICAL_FEATURES.map((f) => r[f])
  );
  const beforeSummary = {
    rowCount: rawRows.length,
    columnCount: 5,
    features: summarizeColumns(NUMERICAL_FEATURES, beforeRawVectors),
  };

  // Step 4: Optional 1.5 * IQR outlier removal across selected numerical features
  if (config.outlierStrategy === 'remove' && cleanRows.length >= 4) {
    const fences: Record<string, { lo: number; hi: number }> = {};
    for (const f of config.selectedFeatures) {
      const sorted = cleanRows.map((r) => r[f]).sort((a, b) => a - b);
      const q1 = quantileLinear(sorted, 0.25);
      const q3 = quantileLinear(sorted, 0.75);
      const iqr = q3 - q1;
      fences[f] = { lo: q1 - 1.5 * iqr, hi: q3 + 1.5 * iqr };
    }
    cleanRows = cleanRows.filter((r) =>
      config.selectedFeatures.every((f) => r[f] >= fences[f].lo && r[f] <= fences[f].hi)
    );
  }

  if (cleanRows.length < 10) {
    return {
      ok: false,
      error: `Only ${cleanRows.length} valid records remain after preprocessing. At least 10 rows are required for clustering.`,
      nextStep: 'Keep outliers, switch missing value handling to impute, or upload a larger CSV dataset.',
      records: [],
      featureNames: [],
      matrix: [],
      means: [],
      scales: [],
      beforeSummary,
      afterSummary: { rowCount: cleanRows.length, columnCount: 0, features: [] },
      warnings,
    };
  }

  // Step 5: Assemble raw feature vectors (selected numerical + optional Gender encoding)
  const featureNames: string[] = [...config.selectedFeatures];
  if (config.genderEncoding === 'binary') {
    featureNames.push('Gender_Binary (Female=0, Male=1)');
    warnings.push(
      'Gender is binary-encoded (0/1). Distance-based clustering will weight categorical gender shifts alongside behavioural features.'
    );
  } else if (config.genderEncoding === 'onehot') {
    featureNames.push('Gender_Female', 'Gender_Male');
    warnings.push(
      'Gender is one-hot encoded. Two extra orthogonal dimensions affect Euclidean distances and cluster geometry.'
    );
  }

  const rawMatrix: number[][] = cleanRows.map((r) => {
    const vec: number[] = config.selectedFeatures.map((f) => r[f]);
    if (config.genderEncoding === 'binary') {
      vec.push(r.Gender === 'Male' ? 1 : 0);
    } else if (config.genderEncoding === 'onehot') {
      vec.push(r.Gender === 'Female' ? 1 : 0, r.Gender === 'Male' ? 1 : 0);
    }
    return vec;
  });

  // Step 6: Compute scaling parameters & check for constant features
  const nCols = featureNames.length;
  const means: number[] = new Array(nCols).fill(0);
  const scales: number[] = new Array(nCols).fill(1);

  for (let c = 0; c < nCols; c++) {
    const colVals = rawMatrix.map((row) => row[c]);
    if (config.scaling === 'standard') {
      const m = computeMean(colVals);
      const sd = computeStd(colVals, 0); // population std matching sklearn StandardScaler
      if (sd === 0 || !Number.isFinite(sd)) {
        return {
          ok: false,
          error: `Feature "${featureNames[c]}" is constant (zero variance) across the active rows and cannot be standardized.`,
          nextStep: 'Exclude the constant feature or upload a dataset with varied values.',
          records: [],
          featureNames,
          matrix: [],
          means: [],
          scales: [],
          beforeSummary,
          afterSummary: { rowCount: cleanRows.length, columnCount: nCols, features: [] },
          warnings,
        };
      }
      means[c] = m;
      scales[c] = sd;
    } else {
      let min = Infinity;
      let max = -Infinity;
      for (const v of colVals) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
      const range = max - min;
      if (range === 0 || !Number.isFinite(range)) {
        return {
          ok: false,
          error: `Feature "${featureNames[c]}" has zero range (min = max = ${min}) and cannot be Min-Max scaled.`,
          nextStep: 'Exclude the constant feature or upload a dataset with varied values.',
          records: [],
          featureNames,
          matrix: [],
          means: [],
          scales: [],
          beforeSummary,
          afterSummary: { rowCount: cleanRows.length, columnCount: nCols, features: [] },
          warnings,
        };
      }
      means[c] = min;
      scales[c] = range;
    }
  }

  const scaledMatrix: number[][] = rawMatrix.map((row) =>
    row.map((val, c) => (val - means[c]) / scales[c])
  );

  const records: PreprocessedRecord[] = cleanRows.map((r, i) => ({
    rowIndex: r.rowIndex,
    CustomerID: r.CustomerID,
    Gender: r.Gender,
    Age: r.Age,
    'Annual Income (k$)': r['Annual Income (k$)'],
    'Spending Score (1-100)': r['Spending Score (1-100)'],
    vector: scaledMatrix[i],
  }));

  const afterSummary = {
    rowCount: records.length,
    columnCount: nCols,
    features: summarizeColumns(featureNames, scaledMatrix),
  };

  return {
    ok: true,
    records,
    featureNames,
    matrix: scaledMatrix,
    means,
    scales,
    beforeSummary,
    afterSummary,
    warnings,
  };
}

export function buildProcessedExportCsv(
  preprocessed: PreprocessedData,
  options: {
    isSample: boolean;
    kmeansLabels?: number[];
    hierarchicalLabels?: number[];
  }
): string {
  const lines: string[] = [];
  if (options.isSample) {
    lines.push('# SAMPLE DATA - not real findings (seeded synthetic dataset)');
  }

  const headers = [
    'RowIndex',
    'CustomerID',
    'Gender',
    'Age',
    'Annual Income (k$)',
    'Spending Score (1-100)',
    ...preprocessed.featureNames.map((f) => `Scaled_${f}`),
  ];
  if (options.kmeansLabels) headers.push('Cluster_KMeans');
  if (options.hierarchicalLabels) headers.push('Cluster_Hierarchical');
  lines.push(headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','));

  preprocessed.records.forEach((rec, i) => {
    const rowCols: Array<string | number> = [
      rec.rowIndex,
      rec.CustomerID ?? '',
      rec.Gender,
      rec.Age,
      rec['Annual Income (k$)'],
      rec['Spending Score (1-100)'],
      ...rec.vector.map((v) => Number(v.toFixed(6))),
    ];
    if (options.kmeansLabels) rowCols.push(options.kmeansLabels[i] ?? '');
    if (options.hierarchicalLabels) rowCols.push(options.hierarchicalLabels[i] ?? '');
    lines.push(rowCols.join(','));
  });

  return lines.join('\n');
}

import {
  CANONICAL_COLUMNS,
  CanonicalColumn,
  ColumnMissingInfo,
  InvalidValueDetail,
  NUMERICAL_FEATURES,
  NumericalFeature,
  OutlierSummary,
  QualityReport,
  RawRow,
} from './types';
import { quantileLinear } from './stats';

const MISSING_TOKENS = new Set(['', 'na', 'n/a', 'nan', 'null', 'none', 'undefined', '-']);

export function isMissingValue(raw: string | undefined | null): boolean {
  if (raw === undefined || raw === null) return true;
  return MISSING_TOKENS.has(raw.trim().toLowerCase());
}

export function normalizeGender(raw: string): {
  canonical: 'Female' | 'Male' | null;
  isInconsistent: boolean;
} {
  const trimmed = raw.trim();
  if (isMissingValue(trimmed)) {
    return { canonical: null, isInconsistent: false };
  }
  if (trimmed === 'Female' || trimmed === 'Male') {
    return { canonical: trimmed, isInconsistent: false };
  }
  const lower = trimmed.toLowerCase();
  if (lower === 'female' || lower === 'f' || lower === 'woman') {
    return { canonical: 'Female', isInconsistent: true };
  }
  if (lower === 'male' || lower === 'm' || lower === 'man') {
    return { canonical: 'Male', isInconsistent: true };
  }
  return { canonical: null, isInconsistent: true };
}

export function parseStrictNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (isMissingValue(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return null;
  return num;
}

export function validateNumericCell(
  col: CanonicalColumn,
  raw: string
): { value: number | null; invalidReason?: string } {
  if (isMissingValue(raw)) {
    return { value: null };
  }
  const num = parseStrictNumber(raw);
  if (num === null) {
    return { value: null, invalidReason: 'Non-numeric value' };
  }

  if (col === 'CustomerID') {
    if (!Number.isInteger(num) || num <= 0) {
      return { value: null, invalidReason: 'CustomerID must be a positive integer' };
    }
    return { value: num };
  }

  if (col === 'Age') {
    if (!Number.isInteger(num)) {
      return { value: null, invalidReason: 'Age must be a whole integer' };
    }
    if (num <= 0 || num > 120) {
      return { value: null, invalidReason: 'Age out of realistic range (1–120)' };
    }
    return { value: num };
  }

  if (col === 'Annual Income (k$)') {
    if (num < 0) {
      return { value: null, invalidReason: 'Annual Income cannot be negative' };
    }
    return { value: num };
  }

  if (col === 'Spending Score (1-100)') {
    if (num < 1 || num > 100) {
      return { value: null, invalidReason: 'Spending Score must be between 1 and 100' };
    }
    return { value: num };
  }

  return { value: num };
}

export function assessDataQuality(rows: RawRow[]): QualityReport {
  const totalRows = rows.length;

  // 1. Missing counts per column
  const missingByColumn: ColumnMissingInfo[] = CANONICAL_COLUMNS.map((column) => {
    const affectedRows: number[] = [];
    for (const r of rows) {
      if (isMissingValue(r[column])) {
        affectedRows.push(r.rowIndex);
      }
    }
    return {
      column,
      missingCount: affectedRows.length,
      missingPct: totalRows > 0 ? (affectedRows.length / totalRows) * 100 : 0,
      affectedRows,
    };
  });

  // 2. Exact duplicate rows (all 5 fields match)
  const seenRowSignatures = new Map<string, number>();
  const exactDuplicateRows: number[] = [];
  for (const r of rows) {
    const sig = [
      r.CustomerID.trim(),
      r.Gender.trim(),
      r.Age.trim(),
      r['Annual Income (k$)'].trim(),
      r['Spending Score (1-100)'].trim(),
    ].join('||');
    if (seenRowSignatures.has(sig)) {
      exactDuplicateRows.push(r.rowIndex);
    } else {
      seenRowSignatures.set(sig, r.rowIndex);
    }
  }

  // 3. Duplicate CustomerIDs (reported separately)
  const idMap = new Map<string, number[]>();
  for (const r of rows) {
    const id = r.CustomerID.trim();
    if (isMissingValue(id)) continue;
    const list = idMap.get(id) ?? [];
    list.push(r.rowIndex);
    idMap.set(id, list);
  }
  const duplicateIds: Array<{ id: string; rows: number[] }> = [];
  for (const [id, rowList] of idMap.entries()) {
    if (rowList.length > 1) {
      duplicateIds.push({ id, rows: rowList });
    }
  }

  // 4. Inconsistent categories & invalid values
  const inconsistentCategories: Array<{ rowIndex: number; rawValue: string }> = [];
  const invalidValues: InvalidValueDetail[] = [];

  const validNumValues: Record<NumericalFeature, Array<{ rowIndex: number; val: number }>> = {
    Age: [],
    'Annual Income (k$)': [],
    'Spending Score (1-100)': [],
  };

  let validForClusteringCount = 0;

  for (const r of rows) {
    const gCheck = normalizeGender(r.Gender);
    if (gCheck.isInconsistent) {
      inconsistentCategories.push({ rowIndex: r.rowIndex, rawValue: r.Gender });
    }

    const idRes = validateNumericCell('CustomerID', r.CustomerID);
    if (idRes.invalidReason) {
      invalidValues.push({
        rowIndex: r.rowIndex,
        column: 'CustomerID',
        rawValue: r.CustomerID,
        reason: idRes.invalidReason,
      });
    }

    let rowNumericValid = true;
    for (const numCol of NUMERICAL_FEATURES) {
      const res = validateNumericCell(numCol, r[numCol]);
      if (res.invalidReason) {
        invalidValues.push({
          rowIndex: r.rowIndex,
          column: numCol,
          rawValue: r[numCol],
          reason: res.invalidReason,
        });
      }
      if (res.value !== null) {
        validNumValues[numCol].push({ rowIndex: r.rowIndex, val: res.value });
      } else {
        rowNumericValid = false;
      }
    }

    if (rowNumericValid && gCheck.canonical !== null) {
      validForClusteringCount++;
    }
  }

  // 5. Outliers via 1.5 * IQR rule
  const outliers: OutlierSummary[] = NUMERICAL_FEATURES.map((column) => {
    const items = validNumValues[column];
    if (items.length < 4) {
      return {
        column,
        q1: 0,
        q3: 0,
        iqr: 0,
        lowerFence: 0,
        upperFence: 0,
        outlierCount: 0,
        affectedRows: [],
        outlierValues: [],
      };
    }
    const sorted = items.map((x) => x.val).sort((a, b) => a - b);
    const q1 = quantileLinear(sorted, 0.25);
    const q3 = quantileLinear(sorted, 0.75);
    const iqr = q3 - q1;
    const lowerFence = q1 - 1.5 * iqr;
    const upperFence = q3 + 1.5 * iqr;
    const flagged = items.filter((x) => x.val < lowerFence || x.val > upperFence);
    return {
      column,
      q1,
      q3,
      iqr,
      lowerFence,
      upperFence,
      outlierCount: flagged.length,
      affectedRows: flagged.map((x) => x.rowIndex),
      outlierValues: flagged.map((x) => x.val),
    };
  });

  const hasMissing = missingByColumn.some((m) => m.missingCount > 0);
  const hasAnyWarning =
    hasMissing ||
    exactDuplicateRows.length > 0 ||
    duplicateIds.length > 0 ||
    inconsistentCategories.length > 0 ||
    invalidValues.length > 0 ||
    outliers.some((o) => o.outlierCount > 0);

  let overallStatus: QualityReport['overallStatus'] = 'clean';
  let blockingReason: string | undefined;

  if (validForClusteringCount < 10) {
    overallStatus = 'blocked';
    blockingReason = `Only ${validForClusteringCount} valid complete rows found. At least 10 valid rows are required for clustering.`;
  } else if (hasAnyWarning) {
    overallStatus = 'warnings';
  }

  return {
    totalRows,
    validForClusteringCount,
    missingByColumn,
    exactDuplicateCount: exactDuplicateRows.length,
    exactDuplicateRows,
    duplicateIdCount: duplicateIds.length,
    duplicateIds,
    inconsistentCategories,
    invalidValues,
    outliers,
    overallStatus,
    blockingReason,
  };
}

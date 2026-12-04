import Papa from 'papaparse';
import {
  CANONICAL_COLUMNS,
  CanonicalColumn,
  ColumnMapping,
  CsvParseOutcome,
  DatasetMetadata,
  RawRow,
} from './types';

const HEADER_ALIASES: Record<CanonicalColumn, string[]> = {
  CustomerID: ['customerid', 'customer_id', 'customer id', 'id', 'custid', 'cust_id'],
  Gender: ['gender', 'genre', 'sex'],
  Age: ['age', 'age_years', 'age (years)', 'customer_age'],
  'Annual Income (k$)': [
    'annual income (k$)',
    'annual_income_(k$)',
    'annual_income',
    'annual income',
    'income',
    'income (k$)',
    'annual income k$',
  ],
  'Spending Score (1-100)': [
    'spending score (1-100)',
    'spending_score_(1-100)',
    'spending_score',
    'spending score',
    'score',
    'spending',
  ],
};

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function computeDatasetHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function suggestColumnMapping(headers: string[]): Partial<ColumnMapping> {
  const mapping: Partial<ColumnMapping> = {};
  const usedHeaders = new Set<string>();

  for (const canonical of CANONICAL_COLUMNS) {
    const aliases = HEADER_ALIASES[canonical];
    // First pass: exact normalized match
    const exactMatch = headers.find((h) => {
      if (usedHeaders.has(h)) return false;
      return normalizeHeader(h) === canonical.toLowerCase();
    });
    if (exactMatch) {
      mapping[canonical] = exactMatch;
      usedHeaders.add(exactMatch);
      continue;
    }

    // Second pass: alias match
    const aliasMatch = headers.find((h) => {
      if (usedHeaders.has(h)) return false;
      const norm = normalizeHeader(h);
      return aliases.includes(norm) || aliases.includes(norm.replace(/_/g, ' '));
    });
    if (aliasMatch) {
      mapping[canonical] = aliasMatch;
      usedHeaders.add(aliasMatch);
    }
  }

  return mapping;
}

export function isCompleteMapping(mapping: Partial<ColumnMapping>): mapping is ColumnMapping {
  const values = CANONICAL_COLUMNS.map((c) => mapping[c]).filter((v): v is string => Boolean(v));
  if (values.length !== CANONICAL_COLUMNS.length) return false;
  return new Set(values).size === CANONICAL_COLUMNS.length;
}

export function applyColumnMapping(
  rawObjectRows: Record<string, string>[],
  mapping: ColumnMapping,
  options: {
    fileName: string;
    isSample: boolean;
    sourceName: string;
    sourceUrl: string;
    accessDate: string;
    rawHeaders: string[];
    rawCsvText?: string;
  }
): CsvParseOutcome {
  if (!isCompleteMapping(mapping)) {
    return {
      ok: false,
      error: 'Column mapping is incomplete or assigns the same CSV column twice.',
      nextStep: 'Map each of the 5 required fields to a distinct CSV column.',
    };
  }

  const rows: RawRow[] = rawObjectRows.map((obj, idx) => ({
    rowIndex: idx + 1,
    CustomerID: String(obj[mapping.CustomerID] ?? '').trim(),
    Gender: String(obj[mapping.Gender] ?? '').trim(),
    Age: String(obj[mapping.Age] ?? '').trim(),
    'Annual Income (k$)': String(obj[mapping['Annual Income (k$)']] ?? '').trim(),
    'Spending Score (1-100)': String(obj[mapping['Spending Score (1-100)']] ?? '').trim(),
  }));

  const hashSource =
    options.rawCsvText ??
    rows
      .map(
        (r) =>
          `${r.CustomerID}|${r.Gender}|${r.Age}|${r['Annual Income (k$)']}|${r['Spending Score (1-100)']}`
      )
      .join('\n');

  const metadata: DatasetMetadata = {
    fileName: options.fileName,
    isSample: options.isSample,
    sourceName: options.sourceName,
    sourceUrl: options.sourceUrl,
    accessDate: options.accessDate,
    rowCount: rows.length,
    columnCount: options.rawHeaders.length,
    rawHeaders: options.rawHeaders,
    columnMapping: mapping,
    datasetHash: computeDatasetHash(hashSource),
  };

  return { ok: true, rows, metadata };
}

export function parseCsvText(
  csvText: string,
  options: {
    fileName: string;
    isSample: boolean;
    sourceName?: string;
    sourceUrl?: string;
    accessDate?: string;
  }
): CsvParseOutcome {
  const trimmed = csvText.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'The selected CSV file is empty.',
      nextStep: 'Choose a valid CSV file with a header row and at least 10 customer records, or reset to the default dataset.',
    };
  }

  // Guard against accidental HTML / JSON / non-CSV uploads
  if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || trimmed.startsWith('{')) {
    return {
      ok: false,
      error: 'The file does not look like a CSV file (HTML or JSON content detected).',
      nextStep: 'Export or select a comma-separated (.csv) file with column headers.',
    };
  }

  const parsed = Papa.parse<Record<string, string>>(trimmed, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return {
      ok: false,
      error: `Unable to parse CSV: ${parsed.errors[0].message}`,
      nextStep: 'Verify the file is UTF-8 comma-separated CSV with a clean header row.',
    };
  }

  const headers = (parsed.meta.fields ?? []).filter((h) => h.length > 0);
  if (headers.length < 5) {
    return {
      ok: false,
      error: `Expected at least 5 columns (CustomerID, Gender, Age, Annual Income, Spending Score), but found ${headers.length}.`,
      nextStep: 'Check that the CSV uses comma delimiters and includes all 5 required columns.',
    };
  }

  if (parsed.data.length === 0) {
    return {
      ok: false,
      error: 'The CSV contains a header row but zero customer records.',
      nextStep: 'Upload a CSV with at least 10 valid customer rows.',
    };
  }

  const suggested = suggestColumnMapping(headers);
  if (!isCompleteMapping(suggested)) {
    return {
      ok: false,
      needsColumnMapping: true,
      headers,
      rawObjectRows: parsed.data,
      suggestedMapping: suggested,
      error: 'Some expected column names were not matched automatically.',
      nextStep: 'Map your CSV headers to the five canonical Mall Customer attributes below.',
    };
  }

  return applyColumnMapping(parsed.data, suggested, {
    fileName: options.fileName,
    isSample: options.isSample,
    sourceName:
      options.sourceName ??
      (options.isSample ? 'Seeded Synthetic Sample' : 'Uploaded CSV Dataset'),
    sourceUrl:
      options.sourceUrl ??
      'https://www.kaggle.com/datasets/vjchoudhary7/customer-segmentation-tutorial-in-python',
    accessDate: options.accessDate ?? '',
    rawHeaders: headers,
    rawCsvText: trimmed,
  });
}

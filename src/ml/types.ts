export type CanonicalColumn =
  | 'CustomerID'
  | 'Gender'
  | 'Age'
  | 'Annual Income (k$)'
  | 'Spending Score (1-100)';

export const CANONICAL_COLUMNS: CanonicalColumn[] = [
  'CustomerID',
  'Gender',
  'Age',
  'Annual Income (k$)',
  'Spending Score (1-100)',
];

export type NumericalFeature = 'Age' | 'Annual Income (k$)' | 'Spending Score (1-100)';

export const NUMERICAL_FEATURES: NumericalFeature[] = [
  'Age',
  'Annual Income (k$)',
  'Spending Score (1-100)',
];

export interface RawRow {
  rowIndex: number; // 1-based CSV data row number
  CustomerID: string;
  Gender: string;
  Age: string;
  'Annual Income (k$)': string;
  'Spending Score (1-100)': string;
}

export interface ParsedRecord {
  rowIndex: number;
  CustomerID: number | null;
  Gender: 'Female' | 'Male' | string | null;
  Age: number | null;
  'Annual Income (k$)': number | null;
  'Spending Score (1-100)': number | null;
}

export interface ColumnMapping {
  CustomerID: string;
  Gender: string;
  Age: string;
  'Annual Income (k$)': string;
  'Spending Score (1-100)': string;
}

export interface DatasetMetadata {
  fileName: string;
  isSample: boolean;
  sourceName: string;
  sourceUrl: string;
  accessDate: string; // User-entered; empty means "Not recorded"
  rowCount: number;
  columnCount: number;
  rawHeaders: string[];
  columnMapping: ColumnMapping;
  datasetHash: string;
}

export interface CsvParseOutcome {
  ok: boolean;
  error?: string;
  nextStep?: string;
  needsColumnMapping?: boolean;
  headers?: string[];
  rawObjectRows?: Record<string, string>[];
  suggestedMapping?: Partial<ColumnMapping>;
  rows?: RawRow[];
  metadata?: DatasetMetadata;
}

export interface ColumnMissingInfo {
  column: CanonicalColumn;
  missingCount: number;
  missingPct: number;
  affectedRows: number[];
}

export interface InvalidValueDetail {
  rowIndex: number;
  column: CanonicalColumn;
  rawValue: string;
  reason: string;
}

export interface OutlierSummary {
  column: NumericalFeature;
  q1: number;
  q3: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  outlierCount: number;
  affectedRows: number[];
  outlierValues: number[];
}

export interface QualityReport {
  totalRows: number;
  validForClusteringCount: number;
  missingByColumn: ColumnMissingInfo[];
  exactDuplicateCount: number;
  exactDuplicateRows: number[];
  duplicateIdCount: number;
  duplicateIds: Array<{ id: string; rows: number[] }>;
  inconsistentCategories: Array<{ rowIndex: number; rawValue: string }>;
  invalidValues: InvalidValueDetail[];
  outliers: OutlierSummary[];
  overallStatus: 'clean' | 'warnings' | 'blocked';
  blockingReason?: string;
}

export type MissingStrategy = 'drop' | 'impute';
export type OutlierStrategy = 'keep' | 'remove';
export type GenderEncoding = 'none' | 'binary' | 'onehot';
export type ScalingMethod = 'standard' | 'minmax';

export interface PreprocessingConfig {
  missingStrategy: MissingStrategy;
  removeExactDuplicates: boolean;
  outlierStrategy: OutlierStrategy;
  genderEncoding: GenderEncoding;
  selectedFeatures: NumericalFeature[];
  scaling: ScalingMethod;
}

export const DEFAULT_PREPROCESSING_CONFIG: PreprocessingConfig = {
  missingStrategy: 'drop',
  removeExactDuplicates: true,
  outlierStrategy: 'keep',
  genderEncoding: 'none',
  selectedFeatures: ['Annual Income (k$)', 'Spending Score (1-100)'],
  scaling: 'standard',
};

export interface FeatureSummaryStat {
  feature: string;
  min: number;
  max: number;
  mean: number;
  stdPop: number;
  stdSample: number;
}

export interface PreprocessedRecord {
  rowIndex: number;
  CustomerID: number | null;
  Gender: 'Female' | 'Male';
  Age: number;
  'Annual Income (k$)': number;
  'Spending Score (1-100)': number;
  vector: number[];
}

export interface PreprocessedData {
  ok: boolean;
  error?: string;
  nextStep?: string;
  records: PreprocessedRecord[];
  featureNames: string[];
  matrix: number[][];
  means: number[];
  scales: number[]; // stdPop or (max - min)
  beforeSummary: {
    rowCount: number;
    columnCount: number;
    features: FeatureSummaryStat[];
  };
  afterSummary: {
    rowCount: number;
    columnCount: number;
    features: FeatureSummaryStat[];
  };
  warnings: string[];
}

export interface DescriptiveStats {
  feature: NumericalFeature;
  count: number;
  mean: number;
  median: number;
  modes: number[];
  hasRepeatedMode: boolean;
  sampleStd: number;
  sampleVariance: number;
  min: number;
  max: number;
  q1: number;
  q3: number;
  iqr: number;
}

export interface CorrelationPair {
  a: NumericalFeature;
  b: NumericalFeature;
  r: number;
  highMulticollinearity: boolean; // |r| >= 0.7
}

export interface CorrelationMatrix {
  features: NumericalFeature[];
  matrix: number[][];
  pairs: CorrelationPair[];
}

export interface GenderNumericalSummary {
  gender: 'Female' | 'Male';
  count: number;
  stats: Record<
    NumericalFeature,
    {
      mean: number;
      median: number;
      sampleStd: number;
      min: number;
      max: number;
      q1: number;
      q3: number;
    }
  >;
}

export interface AgeBandGenderCount {
  band: string;
  Female: number;
  Male: number;
  total: number;
}

export type HierarchicalLinkage = 'ward' | 'complete' | 'average' | 'single';
export type DistanceMetric = 'euclidean' | 'manhattan' | 'cosine';

export interface KMeansSweepPoint {
  k: number;
  wcss: number;
  silhouette: number | null; // null when k=1
}

export interface KMeansResult {
  k: number;
  labels: number[];
  centroidsScaled: number[][];
  centroidsOriginal: Record<string, number>[];
  wcss: number;
  iterations: number;
  clusterSizes: number[];
}

export interface DendrogramNode {
  id: number;
  left?: DendrogramNode;
  right?: DendrogramNode;
  height: number;
  size: number;
  leafIndices: number[];
  label?: string;
}

export interface HierarchicalResult {
  k: number;
  linkage: HierarchicalLinkage;
  metric: DistanceMetric;
  labels: number[];
  clusterMeansOriginal: Record<string, number>[];
  clusterSizes: number[];
  dendrogram: DendrogramNode;
  cutHeight: number;
  truncatedFrom?: number;
}

export interface AlgorithmMetrics {
  algorithm: 'kmeans' | 'hierarchical';
  k: number;
  silhouette: number;
  daviesBouldin: number;
  calinskiHarabasz: number;
  clusterSizes: number[];
}

export interface ClusteringPipelineResult {
  ok: boolean;
  error?: string;
  cacheKey: string;
  maxK: number;
  suggestedK: number;
  sweep: KMeansSweepPoint[];
  kmeans: KMeansResult;
  hierarchical: HierarchicalResult;
  kmeansMetrics: AlgorithmMetrics;
  hierarchicalMetrics: AlgorithmMetrics;
  adjustedRandIndex: number;
  alignmentMap: number[]; // maps raw hierarchical cluster id -> aligned id matching kmeans
}

export interface SegmentProfile {
  clusterId: number;
  count: number;
  sharePct: number;
  ruleName: string;
  friendlyName: string | null;
  age: { mean: number; median: number; zScore: number };
  income: { mean: number; median: number; zScore: number };
  spending: { mean: number; median: number; zScore: number };
  genderMix: { femaleCount: number; maleCount: number; femalePct: number; malePct: number };
  algorithmLabel: string;
}

export interface SegmentRecommendation {
  clusterId: number;
  segmentName: string;
  evidence: string;
  hypothesisAction: string;
  channelOrOffer: string;
  kpi: string;
  experiment: string;
}

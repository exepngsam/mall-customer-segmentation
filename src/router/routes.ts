export type WorkspaceViewId =
  | 'overview'
  | 'dataset'
  | 'eda'
  | 'quality'
  | 'features'
  | 'clustering'
  | 'evaluation'
  | 'segments'
  | 'insights';

export interface WorkspaceRouteMeta {
  id: WorkspaceViewId;
  path: string;
  label: string;
  shortLabel: string;
  academicRef?: string;
  description: string;
}

export const WORKSPACE_ROUTES: WorkspaceRouteMeta[] = [
  {
    id: 'overview',
    path: '/workspace/overview',
    label: 'Overview',
    shortLabel: 'Overview',
    description: 'Dataset status, key counts, model settings, and analytical stages.',
  },
  {
    id: 'dataset',
    path: '/workspace/dataset',
    label: 'Dataset Overview',
    shortLabel: 'Dataset',
    academicRef: '4.1–4.3',
    description: 'Source metadata, attribute definitions, preview table, and target framing.',
  },
  {
    id: 'eda',
    path: '/workspace/eda',
    label: 'Exploratory Analysis',
    shortLabel: 'EDA',
    academicRef: '4.4, 4.7',
    description: 'Distributions, scatter relationships, pair plots, and key observations.',
  },
  {
    id: 'quality',
    path: '/workspace/quality',
    label: 'Data Quality',
    shortLabel: 'Quality',
    academicRef: '4.6',
    description: 'Missingness, duplicates, range validation, and 1.5×IQR outlier checks.',
  },
  {
    id: 'features',
    path: '/workspace/features',
    label: 'Feature Analysis',
    shortLabel: 'Features',
    academicRef: '4.5, §6',
    description: 'Descriptive statistics, Pearson correlations, and preprocessing pipeline.',
  },
  {
    id: 'clustering',
    path: '/workspace/clustering',
    label: 'Clustering',
    shortLabel: 'Clustering',
    academicRef: '§7',
    description: 'K-Means and Hierarchical clustering, elbow/silhouette, and dendrogram.',
  },
  {
    id: 'evaluation',
    path: '/workspace/evaluation',
    label: 'Cluster Evaluation',
    shortLabel: 'Evaluation',
    academicRef: '§8',
    description: 'Internal validity indices, size balance, and Adjusted Rand Index.',
  },
  {
    id: 'segments',
    path: '/workspace/segments',
    label: 'Customer Segments',
    shortLabel: 'Segments',
    academicRef: '§9',
    description: 'Segment explorer, rule-based naming, and population comparisons.',
  },
  {
    id: 'insights',
    path: '/workspace/insights',
    label: 'Insights & Recommendations',
    shortLabel: 'Insights',
    academicRef: '§10',
    description: 'Evidence-backed hypotheses, KPIs, experiments, limitations, and print view.',
  },
];

export const LANDING_PATH = '/';
export const METHODOLOGY_PATH = '/methodology';

export function parseHashRoute(hash: string): string {
  const cleaned = hash.replace(/^#/, '');
  if (!cleaned || cleaned === '/') {
    return LANDING_PATH;
  }
  const normalized = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
  if (normalized === METHODOLOGY_PATH) {
    return METHODOLOGY_PATH;
  }
  const isKnownWorkspace = WORKSPACE_ROUTES.some((r) => r.path === normalized);
  if (isKnownWorkspace) {
    return normalized;
  }
  if (normalized === '/workspace') {
    return '/workspace/overview';
  }
  return LANDING_PATH;
}

export function getWorkspaceRoute(path: string): WorkspaceRouteMeta | undefined {
  return WORKSPACE_ROUTES.find((r) => r.path === path);
}

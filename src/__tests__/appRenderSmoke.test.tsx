import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HashRouterProvider } from '../router/HashRouter';
import { WorkspaceProvider } from '../state/WorkspaceContext';
import { generateSampleCsvString } from '../ml/sampleData';
import { parseCsvText } from '../ml/csvLoader';
import { preprocessDataset } from '../ml/preprocessing';
import { runClusteringPipeline } from '../ml/pipeline';
import { DEFAULT_PREPROCESSING_CONFIG } from '../ml/types';
import { LandingPage } from '../pages/LandingPage';
import { MethodologyPage } from '../pages/MethodologyPage';
import { OverviewView } from '../pages/workspace/OverviewView';
import { DatasetOverviewView } from '../pages/workspace/DatasetOverviewView';
import { ExploratoryAnalysisView } from '../pages/workspace/ExploratoryAnalysisView';
import { DataQualityView } from '../pages/workspace/DataQualityView';
import { FeatureAnalysisView } from '../pages/workspace/FeatureAnalysisView';
import { ClusteringView } from '../pages/workspace/ClusteringView';
import { ClusterEvaluationView } from '../pages/workspace/ClusterEvaluationView';
import { CustomerSegmentsView } from '../pages/workspace/CustomerSegmentsView';
import { InsightsRecommendationsView } from '../pages/workspace/InsightsRecommendationsView';

const sampleCsv = generateSampleCsvString(2025);
const parsed = parseCsvText(sampleCsv, { fileName: 'Sample_Mall_Customers.csv', isSample: true });
const prep = preprocessDataset(parsed.rows!, DEFAULT_PREPROCESSING_CONFIG);
const computedResult = runClusteringPipeline({
  cacheKey: 'smoke',
  preprocessed: prep,
  requestedK: null,
  linkage: 'ward',
  metric: 'euclidean',
});

function renderWithProviders(element: React.ReactElement): string {
  return renderToStaticMarkup(
    <HashRouterProvider>
      <WorkspaceProvider initialClusteringResult={computedResult}>{element}</WorkspaceProvider>
    </HashRouterProvider>
  );
}

describe('full app and workspace view render smoke checks', () => {
  it('renders Section 3.1 dark LandingPage with live counts, sample notice, liquid-glass controls, and no NaN', () => {
    const html = renderWithProviders(<LandingPage />);
    expect(html).toContain('SEGMENT.');
    expect(html).toContain('Mall Customer Segmentation.');
    expect(html).toContain('200 customers');
    expect(html).toContain('5 features');
    expect(html).toContain('K-Means + Hierarchical');
    expect(html).toContain('Explore the Data');
    expect(html).toContain('View Methodology');
    expect(html).toContain('Sample data');
    expect(html).toContain('liquid-glass');
    expect(html).not.toContain('NaN');
  });

  it('renders Section 3.2 MethodologyPage with editorial sections, live cluster plot, and no NaN', () => {
    const html = renderWithProviders(<MethodologyPage />);
    expect(html).toContain('UNDERSTANDING');
    expect(html).toContain('Discover Patterns');
    expect(html).toContain('Identify Segments');
    expect(html).toContain('Drive Decisions');
    expect(html).toContain('TEN RIGOROUS STAGES.');
    expect(html).toContain('FROM RAW DATA');
    expect(html).toContain('SAMPLE DATA – not real findings');
    expect(html).not.toContain('NaN');
  });

  it('renders all 9 workspace views with real computed figures and no NaN', () => {
    const views: Array<{ name: string; el: React.ReactElement; expected: string }> = [
      { name: 'Overview', el: <OverviewView />, expected: 'Analytical Studio Overview' },
      { name: 'Dataset Overview', el: <DatasetOverviewView />, expected: 'Dataset Source and Overview' },
      { name: 'Exploratory Analysis', el: <ExploratoryAnalysisView />, expected: 'Fig 10' },
      { name: 'Data Quality', el: <DataQualityView />, expected: 'Outlier Analysis (1.5 × IQR Rule)' },
      { name: 'Feature Analysis', el: <FeatureAnalysisView />, expected: 'Descriptive Statistical Analysis' },
      { name: 'Clustering', el: <ClusteringView />, expected: 'Agglomerative Dendrogram' },
      { name: 'Cluster Evaluation', el: <ClusterEvaluationView />, expected: 'Equal-k Internal Validity Comparison' },
      { name: 'Customer Segments', el: <CustomerSegmentsView />, expected: 'Customer Segment Explorer' },
      { name: 'Insights', el: <InsightsRecommendationsView />, expected: 'Study Limitations' },
    ];

    for (const v of views) {
      const html = renderWithProviders(v.el);
      expect(html, `${v.name} missing expected content`).toContain(v.expected);
      expect(html, `${v.name} rendered NaN`).not.toContain('NaN');
    }
  });
});

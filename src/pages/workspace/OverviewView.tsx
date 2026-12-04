import React from 'react';
import { WORKSPACE_ROUTES } from '../../router/routes';
import { useRouter } from '../../router/HashRouter';
import { useWorkspace } from '../../state/WorkspaceContext';
import { CsvImportPanel } from '../../components/layout/CsvImportPanel';

export const OverviewView: React.FC = () => {
  const { navigate } = useRouter();
  const {
    rawRows,
    metadata,
    qualityReport,
    preprocessingConfig,
    preprocessed,
    linkage,
    metric,
    clusteringResult,
    isClustering,
  } = useWorkspace();

  return (
    <div className="ws-section">
      <header className="ws-header">
        <p className="eyebrow">Workspace Overview</p>
        <h1 className="ws-title">Analytical Studio Overview</h1>
        <p className="lead-copy" style={{ margin: 0 }}>
          Live unsupervised segmentation workspace. Every table, diagnostic, chart, and marketing
          hypothesis updates automatically from the active dataset and preprocessing settings.
        </p>
      </header>

      <CsvImportPanel />

      <div className="ws-grid-cards" aria-label="Key dataset and model counts">
        <div className="metric-card">
          <span className="metric-card-label">Dataset Mode</span>
          <span className="metric-card-value" style={{ fontSize: '1.15rem' }}>
            {metadata.isSample ? 'Sample Data' : 'Active CSV'}
          </span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            {metadata.fileName}
          </span>
        </div>

        <div className="metric-card">
          <span className="metric-card-label">Raw / Processed Rows</span>
          <span className="metric-card-value">
            {rawRows.length} / {preprocessed.ok ? preprocessed.records.length : 0}
          </span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            {qualityReport.validForClusteringCount} valid raw records
          </span>
        </div>

        <div className="metric-card">
          <span className="metric-card-label">Active Features</span>
          <span className="metric-card-value">
            {preprocessed.ok ? preprocessed.featureNames.length : 0}
          </span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            {preprocessingConfig.scaling === 'standard' ? 'StandardScaler' : 'Min-Max'}
          </span>
        </div>

        <div className="metric-card">
          <span className="metric-card-label">Active Clusters (k)</span>
          <span className="metric-card-value">
            {isClustering ? '…' : clusteringResult?.ok ? clusteringResult.kmeans.k : '—'}
          </span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            {clusteringResult?.ok
              ? `Best silhouette at k=${clusteringResult.suggestedK}`
              : 'Clustering unavailable'}
          </span>
        </div>

        <div className="metric-card">
          <span className="metric-card-label">K-Means Silhouette</span>
          <span className="metric-card-value">
            {clusteringResult?.ok ? clusteringResult.kmeansMetrics.silhouette.toFixed(3) : '—'}
          </span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            {clusteringResult?.ok
              ? `ARI vs Hierarchical: ${clusteringResult.adjustedRandIndex.toFixed(3)}`
              : 'Internal validity metric'}
          </span>
        </div>
      </div>

      <section className="panel" aria-labelledby="active-settings-heading">
        <h2 id="active-settings-heading" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-h3)' }}>
          Current Pipeline Configuration
        </h2>
        <div className="ws-grid-2" style={{ fontSize: 'var(--text-sm)' }}>
          <div>
            <strong>Preprocessing (§6):</strong>
            <ul style={{ margin: '6px 0 0', paddingLeft: '18px', color: 'var(--text-secondary)' }}>
              <li>Features: {preprocessingConfig.selectedFeatures.join(', ')}</li>
              <li>Gender encoding: {preprocessingConfig.genderEncoding}</li>
              <li>Scaling: {preprocessingConfig.scaling === 'standard' ? 'StandardScaler (ddof=0)' : 'Min-Max [0, 1]'}</li>
              <li>Missing: {preprocessingConfig.missingStrategy} · Duplicates removed: {preprocessingConfig.removeExactDuplicates ? 'yes' : 'no'} · Outliers: {preprocessingConfig.outlierStrategy}</li>
            </ul>
          </div>
          <div>
            <strong>Clustering Models (§7):</strong>
            <ul style={{ margin: '6px 0 0', paddingLeft: '18px', color: 'var(--text-secondary)' }}>
              <li>K-Means: k-means++, 10 restarts, max 300 iter, tol 1e-4, seed 42</li>
              <li>Hierarchical: {linkage} linkage, {metric} distance</li>
              <li>Quality status: {qualityReport.overallStatus.toUpperCase()}</li>
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="stages-heading">
        <h2 id="stages-heading" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-h2)' }}>
          Analytical Stages
        </h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))',
            gap: 'var(--space-3)',
          }}
        >
          {WORKSPACE_ROUTES.filter((r) => r.id !== 'overview').map((route) => (
            <a
              key={route.id}
              href={`#${route.path}`}
              className="surface-card"
              style={{
                textDecoration: 'none',
                color: 'var(--ink)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 'var(--space-2)',
                minHeight: '44px',
              }}
              onClick={(e) => {
                e.preventDefault();
                navigate(route.path);
              }}
            >
              <div>
                <span className="eyebrow" style={{ color: 'var(--orange-text)' }}>
                  Section {route.academicRef}
                </span>
                <div style={{ fontWeight: 700, fontSize: 'var(--text-h3)', marginTop: 4 }}>
                  {route.label}
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                  {route.description}
                </p>
              </div>
              <span className="font-ui" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--orange-text)' }}>
                Open view →
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
};

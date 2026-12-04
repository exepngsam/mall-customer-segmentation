import React from 'react';
import { useWorkspace } from '../../state/WorkspaceContext';
import { interpretEvaluationComparison } from '../../ml/interpretation';
import { BarChart } from '../../components/charts/BarChart';
import { FigureCard } from '../../components/charts/FigureCard';

export const ClusterEvaluationView: React.FC = () => {
  const { preprocessed, clusteringResult, isClustering, linkage, metric } = useWorkspace();

  if (!preprocessed.ok) {
    return (
      <div className="ws-section">
        <header className="ws-header">
          <p className="eyebrow">Academic Section 8</p>
          <h1 className="ws-title">Cluster Evaluation</h1>
        </header>
        <div role="alert" className="panel">
          <strong>Evaluation Blocked:</strong> {preprocessed.error}
        </div>
      </div>
    );
  }

  if (isClustering || !clusteringResult) {
    return (
      <div className="ws-section">
        <header className="ws-header">
          <p className="eyebrow">Academic Section 8</p>
          <h1 className="ws-title">Cluster Evaluation</h1>
        </header>
        <div role="status" className="panel">
          Computing internal evaluation indices in Web Worker…
        </div>
      </div>
    );
  }

  if (!clusteringResult.ok) {
    return (
      <div className="ws-section">
        <header className="ws-header">
          <p className="eyebrow">Academic Section 8</p>
          <h1 className="ws-title">Cluster Evaluation</h1>
        </header>
        <div role="alert" className="panel">
          <strong>Evaluation Unavailable:</strong> {clusteringResult.error}
        </div>
      </div>
    );
  }

  const { kmeansMetrics: km, hierarchicalMetrics: hc, adjustedRandIndex: ari } = clusteringResult;
  const interpretation = interpretEvaluationComparison(km, hc, ari);

  const sizeCategories = Array.from({ length: km.k }, (_, idx) => ({
    category: `C${idx}`,
    values: {
      KMeans: km.clusterSizes[idx] ?? 0,
      Hierarchical: hc.clusterSizes[idx] ?? 0,
    },
  }));

  return (
    <div className="ws-section">
      <header className="ws-header">
        <p className="eyebrow">Academic Section 8</p>
        <h1 className="ws-title">Cluster Evaluation & Model Comparison</h1>
        <p className="lead-copy" style={{ margin: 0 }}>
          Side-by-side internal validity metrics for K-Means and Hierarchical Clustering ({linkage},{' '}
          {metric}) at equal k = {km.k}.
        </p>
      </header>

      <div
        role="note"
        className="surface-card"
        style={{ borderLeft: '4px solid var(--accent-orange)', fontSize: 'var(--text-sm)' }}
      >
        <strong>Methodological Note:</strong> Silhouette, Davies-Bouldin, and Calinski-Harabasz are{' '}
        <strong>internal geometric validity measures</strong> computed from feature-space distances.
        Because unsupervised clustering has no ground-truth labels, these numbers are{' '}
        <strong>not supervised classification accuracy</strong>.
      </div>

      <div className="ws-grid-cards">
        <div className="metric-card">
          <span className="metric-card-label">K-Means Silhouette ↑</span>
          <span className="metric-card-value">{km.silhouette.toFixed(4)}</span>
        </div>
        <div className="metric-card">
          <span className="metric-card-label">Hierarchical Silhouette ↑</span>
          <span className="metric-card-value">{hc.silhouette.toFixed(4)}</span>
        </div>
        <div className="metric-card">
          <span className="metric-card-label">Between-Method Agreement (ARI)</span>
          <span className="metric-card-value">{ari.toFixed(4)}</span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            1.0 = identical partitions; 0 = random
          </span>
        </div>
      </div>

      <section className="panel" aria-labelledby="eval-table-heading">
        <h2 id="eval-table-heading" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-h2)' }}>
          Equal-k Internal Validity Comparison (k = {km.k})
        </h2>

        <div className="scroll-container">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Algorithm</th>
                <th scope="col">Silhouette (↑ higher better)</th>
                <th scope="col">Davies-Bouldin (↓ lower better)</th>
                <th scope="col">Calinski-Harabasz (↑ higher better)</th>
                <th scope="col">Cluster Sizes (C0 … C{km.k - 1})</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>K-Means (k-means++, seed 42)</strong></td>
                <td>{km.silhouette.toFixed(4)}</td>
                <td>{km.daviesBouldin.toFixed(4)}</td>
                <td>{km.calinskiHarabasz.toFixed(2)}</td>
                <td>{km.clusterSizes.map((s, i) => `C${i}:${s}`).join(' · ')}</td>
              </tr>
              <tr>
                <td><strong>Hierarchical ({linkage}, {metric})</strong></td>
                <td>{hc.silhouette.toFixed(4)}</td>
                <td>{hc.daviesBouldin.toFixed(4)}</td>
                <td>{hc.calinskiHarabasz.toFixed(2)}</td>
                <td>{hc.clusterSizes.map((s, i) => `C${i}:${s}`).join(' · ')}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p style={{ margin: 'var(--space-4) 0 0', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          <strong>Balanced Interpretation:</strong> {interpretation}
        </p>
      </section>

      <FigureCard
        figureNumber="Fig 16"
        title="Cluster Size Balance Across Algorithms"
        subtitle="Aligned cluster IDs matched by maximum assignment overlap"
        interpretation={`Cluster counts are compared after 1-to-1 overlap alignment (ARI = ${ari.toFixed(3)}). Balanced sizes avoid tiny fragmented groups that cannot support field marketing tests.`}
        textAlternative={`Grouped bar chart comparing cluster sizes between K-Means and Hierarchical clustering for k=${km.k}.`}
      >
        <BarChart
          categories={sizeCategories}
          series={[
            { key: 'KMeans', label: 'K-Means', color: '#2B5B6C' },
            { key: 'Hierarchical', label: 'Hierarchical', color: '#8C5A3C' },
          ]}
          xLabel="Aligned Cluster ID"
        />
      </FigureCard>
    </div>
  );
};

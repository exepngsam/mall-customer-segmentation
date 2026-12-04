import React, { useEffect, useState } from 'react';
import {
  DistanceMetric,
  HierarchicalLinkage,
  NUMERICAL_FEATURES,
  NumericalFeature,
} from '../../ml/types';
import { useWorkspace } from '../../state/WorkspaceContext';
import { FigureCard } from '../../components/charts/FigureCard';
import { ElbowSilhouetteChart } from '../../components/charts/ElbowSilhouetteChart';
import { ScatterPlot } from '../../components/charts/ScatterPlot';
import { DendrogramChart } from '../../components/charts/DendrogramChart';

export const ClusteringView: React.FC = () => {
  const {
    preprocessed,
    preprocessingConfig,
    requestedK,
    setRequestedK,
    linkage,
    setLinkage,
    metric,
    setMetric,
    activeAlgorithm,
    setActiveAlgorithm,
    selectedClusterId,
    setSelectedClusterId,
    clusteringResult,
    isClustering,
  } = useWorkspace();

  const availableAxes = preprocessingConfig.selectedFeatures;
  const [xAxis, setXAxis] = useState<NumericalFeature>(
    availableAxes.includes('Annual Income (k$)') ? 'Annual Income (k$)' : availableAxes[0] ?? 'Age'
  );
  const [yAxis, setYAxis] = useState<NumericalFeature>(
    availableAxes.includes('Spending Score (1-100)')
      ? 'Spending Score (1-100)'
      : availableAxes[1] ?? 'Annual Income (k$)'
  );

  useEffect(() => {
    if (!availableAxes.includes(xAxis)) {
      setXAxis(availableAxes[0] ?? 'Annual Income (k$)');
    }
    if (!availableAxes.includes(yAxis) || yAxis === xAxis) {
      const alt = availableAxes.find((a) => a !== xAxis) ?? availableAxes[1] ?? 'Spending Score (1-100)';
      setYAxis(alt);
    }
  }, [availableAxes, xAxis, yAxis]);

  if (!preprocessed.ok) {
    return (
      <div className="ws-section">
        <header className="ws-header">
          <p className="eyebrow">Academic Section 7</p>
          <h1 className="ws-title">Clustering Models</h1>
        </header>
        <div role="alert" className="panel">
          <strong>Clustering Blocked:</strong> {preprocessed.error}
          {preprocessed.nextStep && <p style={{ marginBottom: 0 }}>{preprocessed.nextStep}</p>}
        </div>
      </div>
    );
  }

  const activeK = clusteringResult?.ok ? clusteringResult.kmeans.k : 2;
  const suggestedK = clusteringResult?.ok ? clusteringResult.suggestedK : 2;
  const maxK = clusteringResult?.ok ? clusteringResult.maxK : 10;

  const activeLabels =
    clusteringResult?.ok
      ? activeAlgorithm === 'kmeans'
        ? clusteringResult.kmeans.labels
        : clusteringResult.hierarchical.labels
      : [];

  const activeCenters =
    clusteringResult?.ok
      ? activeAlgorithm === 'kmeans'
        ? clusteringResult.kmeans.centroidsOriginal
        : clusteringResult.hierarchical.clusterMeansOriginal
      : [];

  const centerPrefix = activeAlgorithm === 'kmeans' ? 'Centroid' : 'Mean';

  return (
    <div className="ws-section">
      <header className="ws-header">
        <p className="eyebrow">Academic Section 7</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
          <h1 className="ws-title">K-Means & Hierarchical Clustering</h1>
          {isClustering && (
            <span role="status" className="ws-badge ws-badge--warn">
              Computing in Worker…
            </span>
          )}
        </div>
        <p className="lead-copy" style={{ margin: 0 }}>
          Both algorithms run in a Web Worker over the identical processed feature matrix (
          {preprocessed.records.length} rows × {preprocessed.featureNames.length} features). Cluster
          IDs and colours are matched across algorithms by maximum overlap.
        </p>
      </header>

      {/* Parameter controls */}
      <section className="panel" aria-label="Clustering parameters">
        <div className="ws-grid-3">
          <div className="ws-control-group">
            <label className="ws-label" htmlFor="cluster-k-select">
              Cluster Count (k) · Suggested k={suggestedK}
            </label>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <select
                id="cluster-k-select"
                className="ws-select"
                style={{ flex: 1 }}
                value={requestedK ?? 'auto'}
                onChange={(e) => {
                  const val = e.target.value;
                  setRequestedK(val === 'auto' ? null : Number(val));
                }}
              >
                <option value="auto">Auto (highest silhouette: k={suggestedK})</option>
                {Array.from({ length: Math.max(0, maxK - 1) }, (_, i) => i + 2).map((kVal) => (
                  <option key={kVal} value={kVal}>
                    k = {kVal} {kVal === suggestedK ? '(highest silhouette)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ws-control-group">
            <label className="ws-label" htmlFor="hc-linkage">
              Hierarchical Linkage
            </label>
            <select
              id="hc-linkage"
              className="ws-select"
              value={linkage}
              onChange={(e) => setLinkage(e.target.value as HierarchicalLinkage)}
            >
              <option value="ward">Ward (minimum variance)</option>
              <option value="complete">Complete (maximum distance)</option>
              <option value="average">Average (UPGMA)</option>
              <option value="single">Single (nearest point)</option>
            </select>
          </div>

          <div className="ws-control-group">
            <label className="ws-label" htmlFor="hc-metric">
              Hierarchical Distance Metric
            </label>
            <select
              id="hc-metric"
              className="ws-select"
              value={metric}
              onChange={(e) => setMetric(e.target.value as DistanceMetric)}
            >
              <option value="euclidean">Euclidean</option>
              <option value="manhattan" disabled={linkage === 'ward'}>
                Manhattan {linkage === 'ward' ? '(disabled for Ward)' : ''}
              </option>
              <option value="cosine" disabled={linkage === 'ward'}>
                Cosine {linkage === 'ward' ? '(disabled for Ward)' : ''}
              </option>
            </select>
            {linkage === 'ward' && (
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                Ward linkage minimizes Euclidean within-cluster variance and supports Euclidean distance only.
              </span>
            )}
          </div>
        </div>

        <div style={{ marginTop: 'var(--space-4)', display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }} role="group" aria-label="Active scatter algorithm">
            <button
              type="button"
              className={`btn ${activeAlgorithm === 'kmeans' ? 'btn-accent' : 'btn-secondary'}`}
              onClick={() => setActiveAlgorithm('kmeans')}
            >
              View K-Means Scatter
            </button>
            <button
              type="button"
              className={`btn ${activeAlgorithm === 'hierarchical' ? 'btn-accent' : 'btn-secondary'}`}
              onClick={() => setActiveAlgorithm('hierarchical')}
            >
              View Hierarchical Scatter
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', alignItems: 'center' }}>
            <label className="ws-label" htmlFor="scatter-x">
              X Axis
            </label>
            <select
              id="scatter-x"
              className="ws-select"
              value={xAxis}
              onChange={(e) => setXAxis(e.target.value as NumericalFeature)}
            >
              {NUMERICAL_FEATURES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

            <label className="ws-label" htmlFor="scatter-y">
              Y Axis
            </label>
            <select
              id="scatter-y"
              className="ws-select"
              value={yAxis}
              onChange={(e) => setYAxis(e.target.value as NumericalFeature)}
            >
              {NUMERICAL_FEATURES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {clusteringResult && !clusteringResult.ok && (
        <div role="alert" className="panel" style={{ borderColor: 'var(--danger)', backgroundColor: '#FFF5F5' }}>
          <strong style={{ color: 'var(--danger)' }}>Clustering Error: </strong>
          {clusteringResult.error}
        </div>
      )}

      {clusteringResult?.ok && (
        <>
          {/* Elbow & Silhouette */}
          <div className="ws-grid-2">
            <FigureCard
              figureNumber="Fig 12"
              title="Elbow Curve (K-Means WCSS)"
              subtitle="k-means++ init, 10 restarts, seed 42; click a point (k >= 2) to inspect"
              interpretation={`Within-cluster sum of squares decreases monotonically from ${clusteringResult.sweep[0]?.wcss.toFixed(1)} (k=1) to ${clusteringResult.sweep[clusteringResult.sweep.length - 1]?.wcss.toFixed(1)} (k=${maxK}). At active k=${activeK}, WCSS is ${clusteringResult.kmeans.wcss.toFixed(2)}.`}
              textAlternative={`Line chart of K-Means WCSS for k=1 to ${maxK}.`}
            >
              <ElbowSilhouetteChart
                sweep={clusteringResult.sweep}
                selectedK={activeK}
                suggestedK={suggestedK}
                mode="elbow"
                onSelectK={(k) => setRequestedK(k)}
              />
            </FigureCard>

            <FigureCard
              figureNumber="Fig 13"
              title="Mean Silhouette Score by k"
              subtitle="Higher values reflect tighter within-cluster cohesion and wider separation"
              interpretation={`Silhouette peaks at k=${suggestedK} (${clusteringResult.sweep.find((s) => s.k === suggestedK)?.silhouette?.toFixed(4)}). Currently evaluating k=${activeK} (${clusteringResult.kmeansMetrics.silhouette.toFixed(4)}).`}
              textAlternative={`Line chart of K-Means Silhouette score for k=2 to ${maxK}, peaking at k=${suggestedK}.`}
            >
              <ElbowSilhouetteChart
                sweep={clusteringResult.sweep}
                selectedK={activeK}
                suggestedK={suggestedK}
                mode="silhouette"
                onSelectK={(k) => setRequestedK(k)}
              />
            </FigureCard>
          </div>

          {/* Cluster Scatter Plot */}
          <FigureCard
            figureNumber="Fig 14"
            title={`${activeAlgorithm === 'kmeans' ? 'K-Means' : `Hierarchical (${linkage}, ${metric})`} Cluster Assignments (k = ${activeK})`}
            subtitle={`Plotted on ${xAxis} vs ${yAxis}; markers denote ${centerPrefix.toLowerCase()}s in original units`}
            interpretation={`Click any point or legend item to highlight a cluster across views. ${activeAlgorithm === 'kmeans' ? 'K-Means centroids minimize squared distance in scaled space' : 'Hierarchical cluster means summarize aligned agglomerative groups'} (${preprocessed.records.length} observations).`}
            textAlternative={`Cluster scatter plot showing ${activeK} segments produced by ${activeAlgorithm}.`}
          >
            <ScatterPlot
              points={preprocessed.records.map((r, i) => ({
                id: r.CustomerID ?? i,
                x: r[xAxis],
                y: r[yAxis],
                groupId: activeLabels[i] ?? 0,
                groupLabel: `C${activeLabels[i] ?? 0}`,
                meta: `ID #${r.CustomerID ?? r.rowIndex}, ${r.Gender}, Age ${r.Age}`,
              }))}
              xLabel={xAxis}
              yLabel={yAxis}
              groupMode="cluster"
              selectedGroupId={selectedClusterId}
              onSelectGroup={setSelectedClusterId}
              centroids={activeCenters.map((c, idx) => ({
                groupId: idx,
                label: `${centerPrefix} C${idx}`,
                x: c[xAxis] ?? 0,
                y: c[yAxis] ?? 0,
              }))}
            />
          </FigureCard>

          {/* Dendrogram */}
          <FigureCard
            figureNumber="Fig 15"
            title={`Agglomerative Dendrogram (${linkage} linkage · ${metric})`}
            subtitle="Dashed line marks the merge height threshold producing k clusters"
            interpretation={`Cutting the tree at height ${clusteringResult.hierarchical.cutHeight.toFixed(2)} yields ${activeK} clusters matching K-Means cluster numbers by maximum assignment overlap (ARI = ${clusteringResult.adjustedRandIndex.toFixed(3)}).`}
            textAlternative={`Dendrogram showing hierarchical merges with cut line at height ${clusteringResult.hierarchical.cutHeight.toFixed(2)}.`}
          >
            <DendrogramChart
              root={clusteringResult.hierarchical.dendrogram}
              cutHeight={clusteringResult.hierarchical.cutHeight}
              k={activeK}
              linkage={linkage}
              metric={metric}
              truncatedFrom={clusteringResult.hierarchical.truncatedFrom}
            />
          </FigureCard>

          {/* Cluster Sizes & Centroids / Cluster Means table */}
          <section className="panel" aria-labelledby="cluster-centers-heading">
            <h2 id="cluster-centers-heading" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-h2)' }}>
              Cluster Sizes & Original-Unit {activeAlgorithm === 'kmeans' ? 'Centroids' : 'Cluster Means'}
            </h2>
            <div className="scroll-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Cluster</th>
                    <th scope="col">Size (n)</th>
                    <th scope="col">Share</th>
                    <th scope="col">Mean Age (yrs)</th>
                    <th scope="col">Mean Annual Income (k$)</th>
                    <th scope="col">Mean Spending Score (1–100)</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCenters.map((c, idx) => {
                    const count =
                      activeAlgorithm === 'kmeans'
                        ? clusteringResult.kmeans.clusterSizes[idx]
                        : clusteringResult.hierarchical.clusterSizes[idx];
                    const share = preprocessed.records.length
                      ? (count / preprocessed.records.length) * 100
                      : 0;
                    return (
                      <tr key={idx}>
                        <td>
                          <strong>
                            C{idx} ({centerPrefix})
                          </strong>
                        </td>
                        <td>{count}</td>
                        <td>{share.toFixed(1)}%</td>
                        <td>{(c.Age ?? 0).toFixed(1)}</td>
                        <td>{(c['Annual Income (k$)'] ?? 0).toFixed(1)}</td>
                        <td>{(c['Spending Score (1-100)'] ?? 0).toFixed(1)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

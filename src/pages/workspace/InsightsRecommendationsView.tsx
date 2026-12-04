import React, { useMemo } from 'react';
import { useWorkspace } from '../../state/WorkspaceContext';
import {
  DATASET_LIMITATIONS,
  buildSegmentProfiles,
  buildSegmentRecommendations,
} from '../../ml/interpretation';

export const InsightsRecommendationsView: React.FC = () => {
  const {
    metadata,
    preprocessed,
    preprocessingConfig,
    clusteringResult,
    isClustering,
    activeAlgorithm,
    linkage,
    metric,
  } = useWorkspace();

  const recommendations = useMemo(() => {
    if (!preprocessed.ok || !clusteringResult?.ok) return null;
    const labels =
      activeAlgorithm === 'kmeans'
        ? clusteringResult.kmeans.labels
        : clusteringResult.hierarchical.labels;
    const algoLabel =
      activeAlgorithm === 'kmeans'
        ? `K-Means (k=${clusteringResult.kmeans.k})`
        : `Hierarchical (${linkage}, ${metric}, k=${clusteringResult.hierarchical.k})`;
    const profiles = buildSegmentProfiles(
      preprocessed.records,
      labels,
      clusteringResult.kmeans.k,
      algoLabel
    );
    return {
      algoLabel,
      items: buildSegmentRecommendations(profiles),
    };
  }, [preprocessed, clusteringResult, activeAlgorithm, linkage, metric]);

  if (!preprocessed.ok) {
    return (
      <div className="ws-section">
        <header className="ws-header">
          <p className="eyebrow">Academic Section 10</p>
          <h1 className="ws-title">Insights & Recommendations</h1>
        </header>
        <div role="alert" className="panel">
          <strong>Recommendations Blocked:</strong> {preprocessed.error}
        </div>
      </div>
    );
  }

  if (isClustering || !clusteringResult) {
    return (
      <div className="ws-section">
        <header className="ws-header">
          <p className="eyebrow">Academic Section 10</p>
          <h1 className="ws-title">Insights & Recommendations</h1>
        </header>
        <div role="status" className="panel">
          Generating evidence-linked segment hypotheses…
        </div>
      </div>
    );
  }

  if (!recommendations) {
    return (
      <div className="ws-section">
        <header className="ws-header">
          <p className="eyebrow">Academic Section 10</p>
          <h1 className="ws-title">Insights & Recommendations</h1>
        </header>
        <div role="alert" className="panel">
          <strong>Recommendations Unavailable:</strong> {clusteringResult.error}
        </div>
      </div>
    );
  }

  return (
    <div className="ws-section">
      <header className="ws-header">
        <p className="eyebrow">Academic Section 10</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
          <h1 className="ws-title">Insights & Marketing Hypotheses</h1>
          <button
            type="button"
            className="btn btn-primary no-print"
            onClick={() => window.print()}
          >
            Print Summary
          </button>
        </div>
        <p className="lead-copy" style={{ margin: 0 }}>
          Actionable segment hypotheses derived from {recommendations.algoLabel} on{' '}
          <strong>{metadata.fileName}</strong> (features:{' '}
          {preprocessingConfig.selectedFeatures.join(', ')}).
        </p>
      </header>

      {metadata.isSample && (
        <div role="note" className="panel" style={{ backgroundColor: '#FFF6E8', borderColor: 'rgba(128,83,10,0.4)' }}>
          <strong>SAMPLE DATA – not real findings:</strong> Recommendations below reflect synthetic
          sample clusters and should only be interpreted as real marketing guidance after loading the
          authentic dataset.
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
          gap: 'var(--space-4)',
        }}
      >
        {recommendations.items.map((rec) => (
          <article key={rec.clusterId} className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <div>
              <span className="eyebrow" style={{ color: 'var(--orange-text)' }}>
                Cluster {rec.clusterId} · Hypothesis to Test
              </span>
              <h2 style={{ margin: '4px 0 0', fontSize: 'var(--text-h3)' }}>{rec.segmentName}</h2>
            </div>

            <div style={{ fontSize: 'var(--text-sm)' }}>
              <strong>Observed Evidence:</strong>
              <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)' }} className="tabular-nums">
                {rec.evidence}
              </p>
            </div>

            <div style={{ fontSize: 'var(--text-sm)' }}>
              <strong>Recommended Action:</strong>
              <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)' }}>
                {rec.hypothesisAction}
              </p>
            </div>

            <div style={{ fontSize: 'var(--text-sm)' }}>
              <strong>Channel / Offer Idea:</strong>
              <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)' }}>
                {rec.channelOrOffer}
              </p>
            </div>

            <div style={{ fontSize: 'var(--text-sm)' }}>
              <strong>Measurable KPI:</strong>
              <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)' }}>{rec.kpi}</p>
            </div>

            <div style={{ fontSize: 'var(--text-sm)', paddingTop: 'var(--space-2)', borderTop: '1px solid var(--border)' }}>
              <strong>Simple Experiment:</strong>
              <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)' }}>{rec.experiment}</p>
            </div>
          </article>
        ))}
      </div>

      {/* Limitations */}
      <section className="panel" aria-labelledby="limitations-heading">
        <h2 id="limitations-heading" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-h2)' }}>
          Study Limitations & Methodological Caveats
        </h2>
        <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: 'var(--text-sm)' }}>
          {DATASET_LIMITATIONS.map((lim, i) => (
            <li key={i}>{lim}</li>
          ))}
        </ul>
      </section>
    </div>
  );
};

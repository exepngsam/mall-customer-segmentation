import React, { useMemo } from 'react';
import { useWorkspace } from '../../state/WorkspaceContext';
import { buildSegmentProfiles } from '../../ml/interpretation';
import { computeDescriptiveStats } from '../../ml/stats';
import { getClusterColor } from '../../ml/clusterPalette';

export const CustomerSegmentsView: React.FC = () => {
  const {
    preprocessed,
    preprocessingConfig,
    clusteringResult,
    isClustering,
    activeAlgorithm,
    setActiveAlgorithm,
    selectedClusterId,
    setSelectedClusterId,
    linkage,
    metric,
  } = useWorkspace();

  const bundle = useMemo(() => {
    if (!preprocessed.ok || !clusteringResult?.ok) return null;
    const labels =
      activeAlgorithm === 'kmeans'
        ? clusteringResult.kmeans.labels
        : clusteringResult.hierarchical.labels;
    const algoLabel =
      activeAlgorithm === 'kmeans'
        ? `K-Means (k=${clusteringResult.kmeans.k}, ${preprocessingConfig.scaling})`
        : `Hierarchical ${linkage}/${metric} (k=${clusteringResult.hierarchical.k}, ${preprocessingConfig.scaling})`;

    const profiles = buildSegmentProfiles(
      preprocessed.records,
      labels,
      clusteringResult.kmeans.k,
      algoLabel
    );
    const popStats = computeDescriptiveStats(preprocessed.records);
    return { profiles, popStats };
  }, [preprocessed, clusteringResult, activeAlgorithm, preprocessingConfig.scaling, linkage, metric]);

  if (!preprocessed.ok) {
    return (
      <div className="ws-section">
        <header className="ws-header">
          <p className="eyebrow">Academic Section 9</p>
          <h1 className="ws-title">Customer Segments</h1>
        </header>
        <div role="alert" className="panel">
          <strong>Segments Blocked:</strong> {preprocessed.error}
        </div>
      </div>
    );
  }

  if (isClustering || !clusteringResult) {
    return (
      <div className="ws-section">
        <header className="ws-header">
          <p className="eyebrow">Academic Section 9</p>
          <h1 className="ws-title">Customer Segments</h1>
        </header>
        <div role="status" className="panel">
          Computing customer segment profiles in Web Worker…
        </div>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="ws-section">
        <header className="ws-header">
          <p className="eyebrow">Academic Section 9</p>
          <h1 className="ws-title">Customer Segments</h1>
        </header>
        <div role="alert" className="panel">
          <strong>Segments Unavailable:</strong> {clusteringResult.error}
        </div>
      </div>
    );
  }

  const activeId = selectedClusterId ?? 0;
  const activeProfile = bundle.profiles[activeId] ?? bundle.profiles[0];
  const popAge = bundle.popStats[0];
  const popInc = bundle.popStats[1];
  const popSpend = bundle.popStats[2];

  return (
    <div className="ws-section">
      <header className="ws-header">
        <p className="eyebrow">Academic Section 9</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
          <h1 className="ws-title">Customer Segment Explorer</h1>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }} role="group" aria-label="Algorithm source">
            <button
              type="button"
              className={`btn ${activeAlgorithm === 'kmeans' ? 'btn-accent' : 'btn-secondary'}`}
              onClick={() => setActiveAlgorithm('kmeans')}
            >
              K-Means
            </button>
            <button
              type="button"
              className={`btn ${activeAlgorithm === 'hierarchical' ? 'btn-accent' : 'btn-secondary'}`}
              onClick={() => setActiveAlgorithm('hierarchical')}
            >
              Hierarchical
            </button>
          </div>
        </div>
        <p className="lead-copy" style={{ margin: 0 }}>
          Segment names are computed deterministically by comparing each cluster mean against the
          overall sample mean in overall standard deviations (High ≥ +0.5 SD, Low ≤ −0.5 SD).
        </p>
      </header>

      <div
        role="note"
        className="surface-card"
        style={{ fontSize: 'var(--text-sm)', borderLeft: '4px solid var(--ink)' }}
      >
        <strong>Scope Reminder:</strong> This dataset has no purchase history, transaction count,
        loyalty status, or revenue figures. <em>Spending Score (1–100)</em> is a mall-assigned
        behavioural index, not currency spent or customer lifetime value.
      </div>

      {/* Segment selector */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
          gap: 'var(--space-3)',
        }}
        role="tablist"
        aria-label="Select customer segment"
      >
        {bundle.profiles.map((seg) => {
          const selected = seg.clusterId === activeProfile.clusterId;
          const color = getClusterColor(seg.clusterId, selected ? seg.clusterId : null);
          return (
            <button
              key={seg.clusterId}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setSelectedClusterId(seg.clusterId)}
              style={{
                minHeight: '72px',
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-md)',
                border: selected ? '2px solid var(--ink)' : '1px solid var(--border)',
                backgroundColor: selected ? 'var(--bg-surface)' : 'var(--bg-panel)',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-ui)', fontWeight: 700, fontSize: 'var(--text-xs)' }}>
                  <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: color }} />
                  CLUSTER {seg.clusterId}
                </span>
                <span className="tabular-nums" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                  {seg.count} ({seg.sharePct.toFixed(1)}%)
                </span>
              </div>
              <strong style={{ fontSize: 'var(--text-sm)' }}>{seg.ruleName}</strong>
              {seg.friendlyName && (
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--orange-text)', fontWeight: 600 }}>
                  {seg.friendlyName}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected segment detail card */}
      <section className="panel" aria-labelledby="seg-detail-title">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
          <div>
            <span className="eyebrow" style={{ color: 'var(--orange-text)' }}>
              Cluster {activeProfile.clusterId} · {activeProfile.algorithmLabel}
            </span>
            <h2 id="seg-detail-title" style={{ margin: '4px 0 0', fontSize: 'var(--text-h2)' }}>
              {activeProfile.ruleName}
              {activeProfile.friendlyName ? ` — ${activeProfile.friendlyName}` : ''}
            </h2>
          </div>
          <div className="tabular-nums" style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 800, fontSize: 'var(--text-h2)' }}>
              {activeProfile.count} customers
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
              {activeProfile.sharePct.toFixed(1)}% of active sample · Features:{' '}
              {preprocessingConfig.selectedFeatures.join(' + ')}
            </div>
          </div>
        </div>

        <div className="scroll-container">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Attribute</th>
                <th scope="col">Segment Mean</th>
                <th scope="col">Segment Median</th>
                <th scope="col">Overall Mean (SD)</th>
                <th scope="col">Difference (z-score)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Age (years)</strong></td>
                <td>{activeProfile.age.mean.toFixed(1)}</td>
                <td>{activeProfile.age.median.toFixed(1)}</td>
                <td>
                  {popAge.mean.toFixed(1)} ({popAge.sampleStd.toFixed(1)})
                </td>
                <td>
                  {activeProfile.age.zScore >= 0 ? '+' : ''}
                  {activeProfile.age.zScore.toFixed(2)} SD
                </td>
              </tr>
              <tr>
                <td><strong>Annual Income (k$)</strong></td>
                <td>{activeProfile.income.mean.toFixed(1)}</td>
                <td>{activeProfile.income.median.toFixed(1)}</td>
                <td>
                  {popInc.mean.toFixed(1)} ({popInc.sampleStd.toFixed(1)})
                </td>
                <td>
                  {activeProfile.income.zScore >= 0 ? '+' : ''}
                  {activeProfile.income.zScore.toFixed(2)} SD
                </td>
              </tr>
              <tr>
                <td><strong>Spending Score (1–100)</strong></td>
                <td>{activeProfile.spending.mean.toFixed(1)}</td>
                <td>{activeProfile.spending.median.toFixed(1)}</td>
                <td>
                  {popSpend.mean.toFixed(1)} ({popSpend.sampleStd.toFixed(1)})
                </td>
                <td>
                  {activeProfile.spending.zScore >= 0 ? '+' : ''}
                  {activeProfile.spending.zScore.toFixed(2)} SD
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 'var(--space-4)', fontSize: 'var(--text-sm)' }} className="tabular-nums">
          <strong>Gender Mix:</strong> Female {activeProfile.genderMix.femaleCount} (
          {activeProfile.genderMix.femalePct.toFixed(1)}%) · Male{' '}
          {activeProfile.genderMix.maleCount} ({activeProfile.genderMix.malePct.toFixed(1)}%)
        </div>
      </section>
    </div>
  );
};

import React, { useMemo } from 'react';
import {
  GenderEncoding,
  MissingStrategy,
  NUMERICAL_FEATURES,
  NumericalFeature,
  OutlierStrategy,
  ScalingMethod,
} from '../../ml/types';
import {
  computeCorrelationMatrix,
  computeDescriptiveStats,
  computeGenderBreakdown,
} from '../../ml/stats';
import { buildProcessedExportCsv } from '../../ml/preprocessing';
import { interpretCorrelation, interpretGenderDifferences } from '../../ml/interpretation';
import { useWorkspace } from '../../state/WorkspaceContext';
import { FigureCard } from '../../components/charts/FigureCard';
import { CorrelationHeatmap } from '../../components/charts/CorrelationHeatmap';

export const FeatureAnalysisView: React.FC = () => {
  const {
    metadata,
    preprocessingConfig,
    setPreprocessingConfig,
    preprocessed,
    clusteringResult,
  } = useWorkspace();

  const statsBundle = useMemo(() => {
    if (!preprocessed.ok || preprocessed.records.length === 0) return null;
    const desc = computeDescriptiveStats(preprocessed.records);
    const corr = computeCorrelationMatrix(preprocessed.records);
    const genderSummary = computeGenderBreakdown(preprocessed.records);
    return { desc, corr, genderSummary };
  }, [preprocessed]);

  const toggleFeature = (feature: NumericalFeature) => {
    setPreprocessingConfig((prev) => {
      const exists = prev.selectedFeatures.includes(feature);
      if (exists && prev.selectedFeatures.length <= 2) {
        return prev; // enforce minimum of 2 numerical features
      }
      const next = exists
        ? prev.selectedFeatures.filter((f) => f !== feature)
        : [...prev.selectedFeatures, feature];
      return { ...prev, selectedFeatures: next };
    });
  };

  const handleDownloadCsv = () => {
    if (!preprocessed.ok) return;
    const csv = buildProcessedExportCsv(preprocessed, {
      isSample: metadata.isSample,
      kmeansLabels: clusteringResult?.ok ? clusteringResult.kmeans.labels : undefined,
      hierarchicalLabels: clusteringResult?.ok ? clusteringResult.hierarchical.labels : undefined,
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = metadata.isSample
      ? 'sample_processed_mall_customers.csv'
      : 'processed_mall_customers_clusters.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="ws-section">
      <header className="ws-header">
        <p className="eyebrow">Academic Section 4.5 & Section 6</p>
        <h1 className="ws-title">Feature Analysis & Preprocessing</h1>
        <p className="lead-copy" style={{ margin: 0 }}>
          Descriptive statistics (sample variance n−1, linear quartiles), Pearson correlations,
          gender group summaries, and the live preprocessing pipeline driving all clustering runs.
        </p>
      </header>

      {/* Section 6: Preprocessing Pipeline Controls */}
      <section className="panel" aria-labelledby="sec-6">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
          <div>
            <p className="eyebrow" style={{ color: 'var(--orange-text)' }}>
              Section 6 · Interactive Pipeline
            </p>
            <h2 id="sec-6" style={{ margin: '4px 0 0', fontSize: 'var(--text-h2)' }}>
              Preprocessing & Feature Engineering Controls
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!preprocessed.ok}
            onClick={handleDownloadCsv}
          >
            Download Processed CSV
          </button>
        </div>

        <div className="ws-grid-3">
          <div className="ws-control-group">
            <label className="ws-label" htmlFor="prep-missing">
              1 & 3. Missing & Invalid Values
            </label>
            <select
              id="prep-missing"
              className="ws-select"
              value={preprocessingConfig.missingStrategy}
              onChange={(e) =>
                setPreprocessingConfig((prev) => ({
                  ...prev,
                  missingStrategy: e.target.value as MissingStrategy,
                }))
              }
            >
              <option value="drop">Drop incomplete rows (default)</option>
              <option value="impute">Impute median (numeric) / mode (Gender)</option>
            </select>
          </div>

          <div className="ws-control-group">
            <span className="ws-label">2. Exact Duplicates</span>
            <label className="ws-check-row">
              <input
                type="checkbox"
                checked={preprocessingConfig.removeExactDuplicates}
                onChange={(e) =>
                  setPreprocessingConfig((prev) => ({
                    ...prev,
                    removeExactDuplicates: e.target.checked,
                  }))
                }
              />
              <span>Remove exact duplicate rows</span>
            </label>
          </div>

          <div className="ws-control-group">
            <label className="ws-label" htmlFor="prep-outliers">
              4. Outliers (1.5 × IQR)
            </label>
            <select
              id="prep-outliers"
              className="ws-select"
              value={preprocessingConfig.outlierStrategy}
              onChange={(e) =>
                setPreprocessingConfig((prev) => ({
                  ...prev,
                  outlierStrategy: e.target.value as OutlierStrategy,
                }))
              }
            >
              <option value="keep">Keep outliers (default)</option>
              <option value="remove">Remove 1.5 × IQR outliers</option>
            </select>
          </div>

          <div className="ws-control-group">
            <label className="ws-label" htmlFor="prep-gender">
              5. Gender Encoding (Optional)
            </label>
            <select
              id="prep-gender"
              className="ws-select"
              value={preprocessingConfig.genderEncoding}
              onChange={(e) =>
                setPreprocessingConfig((prev) => ({
                  ...prev,
                  genderEncoding: e.target.value as GenderEncoding,
                }))
              }
            >
              <option value="none">Exclude Gender (default)</option>
              <option value="binary">Binary encode (Female=0, Male=1)</option>
              <option value="onehot">One-hot encode (2 columns)</option>
            </select>
          </div>

          <div className="ws-control-group">
            <span className="ws-label">6. Clustering Features (min 2)</span>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {NUMERICAL_FEATURES.map((f) => {
                const checked = preprocessingConfig.selectedFeatures.includes(f);
                const disableUncheck = checked && preprocessingConfig.selectedFeatures.length <= 2;
                return (
                  <label key={f} className="ws-check-row">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disableUncheck}
                      onChange={() => toggleFeature(f)}
                    />
                    <span>{f}</span>
                  </label>
                );
              })}
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                CustomerID is locked out (identifier, never clustered).
              </span>
            </div>
          </div>

          <div className="ws-control-group">
            <label className="ws-label" htmlFor="prep-scaling">
              7. Feature Scaling
            </label>
            <select
              id="prep-scaling"
              className="ws-select"
              value={preprocessingConfig.scaling}
              onChange={(e) =>
                setPreprocessingConfig((prev) => ({
                  ...prev,
                  scaling: e.target.value as ScalingMethod,
                }))
              }
            >
              <option value="standard">StandardScaler (ddof=0, default)</option>
              <option value="minmax">Min-Max [0, 1]</option>
            </select>
          </div>
        </div>

        {preprocessed.warnings.map((w, i) => (
          <div
            key={i}
            role="status"
            className="surface-card"
            style={{
              marginTop: 'var(--space-4)',
              backgroundColor: '#FFF6E8',
              borderColor: 'rgba(128, 83, 10, 0.35)',
              color: 'var(--warning)',
              fontSize: 'var(--text-sm)',
            }}
          >
            <strong>Distance Geometry Notice:</strong> {w}
          </div>
        ))}

        {!preprocessed.ok && (
          <div
            role="alert"
            className="surface-card"
            style={{
              marginTop: 'var(--space-4)',
              borderColor: 'var(--danger)',
              backgroundColor: '#FFF5F5',
            }}
          >
            <strong style={{ color: 'var(--danger)' }}>Preprocessing Error: </strong>
            {preprocessed.error}
            {preprocessed.nextStep && (
              <p style={{ margin: '4px 0 0', fontSize: 'var(--text-sm)' }}>
                Next step: {preprocessed.nextStep}
              </p>
            )}
          </div>
        )}

        {/* Before / After Summary */}
        <div style={{ marginTop: 'var(--space-5)' }}>
          <h3 style={{ margin: '0 0 var(--space-3)' }}>Before / After Preprocessing Summary</h3>
          <p style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }} className="tabular-nums">
            Before: <strong>{preprocessed.beforeSummary.rowCount}</strong> raw rows ×{' '}
            <strong>{preprocessed.beforeSummary.columnCount}</strong> columns → After:{' '}
            <strong>{preprocessed.afterSummary.rowCount}</strong> clean rows ×{' '}
            <strong>{preprocessed.afterSummary.columnCount}</strong> clustering features.
          </p>

          <div className="scroll-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Stage</th>
                  <th scope="col">Feature</th>
                  <th scope="col">Min</th>
                  <th scope="col">Max</th>
                  <th scope="col">Mean</th>
                  <th scope="col">Pop. SD (ddof=0)</th>
                  <th scope="col">Sample SD (n−1)</th>
                </tr>
              </thead>
              <tbody>
                {preprocessed.beforeSummary.features.map((f) => (
                  <tr key={`before-${f.feature}`}>
                    <td>Before (unscaled)</td>
                    <td><strong>{f.feature}</strong></td>
                    <td>{f.min.toFixed(2)}</td>
                    <td>{f.max.toFixed(2)}</td>
                    <td>{f.mean.toFixed(2)}</td>
                    <td>{f.stdPop.toFixed(3)}</td>
                    <td>{f.stdSample.toFixed(3)}</td>
                  </tr>
                ))}
                {preprocessed.afterSummary.features.map((f) => (
                  <tr key={`after-${f.feature}`} style={{ backgroundColor: 'rgba(244, 242, 238, 0.7)' }}>
                    <td>After ({preprocessingConfig.scaling})</td>
                    <td><strong>{f.feature}</strong></td>
                    <td>{f.min.toFixed(3)}</td>
                    <td>{f.max.toFixed(3)}</td>
                    <td>{f.mean.toFixed(4)}</td>
                    <td>{f.stdPop.toFixed(4)}</td>
                    <td>{f.stdSample.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 4.5: Statistical Analysis */}
      {statsBundle && (
        <>
          <section className="panel" aria-labelledby="sec-4-5-stats">
            <p className="eyebrow" style={{ color: 'var(--orange-text)' }}>
              4.5
            </p>
            <h2 id="sec-4-5-stats" style={{ margin: '4px 0 var(--space-4)', fontSize: 'var(--text-h2)' }}>
              Descriptive Statistical Analysis (Original Units)
            </h2>

            <div className="scroll-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Feature</th>
                    <th scope="col">Count</th>
                    <th scope="col">Mean</th>
                    <th scope="col">Median</th>
                    <th scope="col">Mode(s)</th>
                    <th scope="col">Sample SD (n−1)</th>
                    <th scope="col">Sample Var (n−1)</th>
                    <th scope="col">Min</th>
                    <th scope="col">Q1</th>
                    <th scope="col">Q3</th>
                    <th scope="col">Max</th>
                  </tr>
                </thead>
                <tbody>
                  {statsBundle.desc.map((s) => (
                    <tr key={s.feature}>
                      <td><strong>{s.feature}</strong></td>
                      <td>{s.count}</td>
                      <td>{s.mean.toFixed(2)}</td>
                      <td>{s.median.toFixed(2)}</td>
                      <td>{s.hasRepeatedMode ? s.modes.join(', ') : 'no repeated value'}</td>
                      <td>{s.sampleStd.toFixed(2)}</td>
                      <td>{s.sampleVariance.toFixed(2)}</td>
                      <td>{s.min}</td>
                      <td>{s.q1.toFixed(2)}</td>
                      <td>{s.q3.toFixed(2)}</td>
                      <td>{s.max}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="ws-grid-2">
            <FigureCard
              figureNumber="Fig 11"
              title="Pearson Correlation Matrix (Age, Income, Score)"
              subtitle="Linear correlation values; |r| >= 0.70 flagged for multicollinearity"
              interpretation={`${interpretCorrelation(statsBundle.corr)} Note: Correlation is not causation.`}
              textAlternative="Pearson correlation heatmap over Age, Annual Income, and Spending Score."
            >
              <CorrelationHeatmap correlation={statsBundle.corr} />
            </FigureCard>

            <section className="panel" aria-labelledby="sec-4-5-gender">
              <h2 id="sec-4-5-gender" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-h3)' }}>
                Gender vs Numerical Features
              </h2>
              <p style={{ margin: '0 0 var(--space-4)', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                {interpretGenderDifferences(statsBundle.genderSummary)}
              </p>

              <div className="scroll-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Gender (n)</th>
                      <th scope="col">Feature</th>
                      <th scope="col">Mean</th>
                      <th scope="col">Median</th>
                      <th scope="col">Sample SD</th>
                      <th scope="col">IQR (Q1–Q3)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statsBundle.genderSummary.map((g) =>
                      NUMERICAL_FEATURES.map((f, idx) => (
                        <tr key={`${g.gender}-${f}`}>
                          <td>{idx === 0 ? <strong>{g.gender} ({g.count})</strong> : ''}</td>
                          <td>{f}</td>
                          <td>{g.stats[f].mean.toFixed(2)}</td>
                          <td>{g.stats[f].median.toFixed(2)}</td>
                          <td>{g.stats[f].sampleStd.toFixed(2)}</td>
                          <td>
                            {g.stats[f].q1.toFixed(1)}–{g.stats[f].q3.toFixed(1)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};

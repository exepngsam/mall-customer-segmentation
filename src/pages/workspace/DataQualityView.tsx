import React from 'react';
import { useWorkspace } from '../../state/WorkspaceContext';
import { summarizeQualityImpact } from '../../ml/interpretation';

export const DataQualityView: React.FC = () => {
  const { qualityReport } = useWorkspace();
  const impactNotes = summarizeQualityImpact(qualityReport);

  const badgeClass =
    qualityReport.overallStatus === 'clean'
      ? 'ws-badge ws-badge--clean'
      : qualityReport.overallStatus === 'warnings'
        ? 'ws-badge ws-badge--warn'
        : 'ws-badge ws-badge--error';

  const statusLabel =
    qualityReport.overallStatus === 'clean'
      ? 'Clean — Ready for Modelling'
      : qualityReport.overallStatus === 'warnings'
        ? 'Warnings Flagged — Review Below'
        : 'Blocked — Too Few Valid Rows';

  return (
    <div className="ws-section">
      <header className="ws-header">
        <p className="eyebrow">Academic Section 4.6</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
          <h1 className="ws-title">Data Quality Assessment</h1>
          <span className={badgeClass}>{statusLabel}</span>
        </div>
        <p className="lead-copy" style={{ margin: 0 }}>
          Systematic audit of missingness, exact duplicates vs duplicate IDs, category consistency,
          value validity, and 1.5 × IQR outliers on the raw dataset.
        </p>
      </header>

      {qualityReport.blockingReason && (
        <div role="alert" className="panel" style={{ borderColor: 'var(--danger)', backgroundColor: '#FFF5F5' }}>
          <strong style={{ color: 'var(--danger)' }}>Clustering Blocked: </strong>
          {qualityReport.blockingReason}
        </div>
      )}

      <div className="ws-grid-cards">
        <div className="metric-card">
          <span className="metric-card-label">Total Raw Rows</span>
          <span className="metric-card-value">{qualityReport.totalRows}</span>
        </div>
        <div className="metric-card">
          <span className="metric-card-label">Valid Complete Rows</span>
          <span className="metric-card-value">{qualityReport.validForClusteringCount}</span>
        </div>
        <div className="metric-card">
          <span className="metric-card-label">Exact Duplicate Rows</span>
          <span className="metric-card-value">{qualityReport.exactDuplicateCount}</span>
        </div>
        <div className="metric-card">
          <span className="metric-card-label">Duplicate CustomerIDs</span>
          <span className="metric-card-value">{qualityReport.duplicateIdCount}</span>
        </div>
        <div className="metric-card">
          <span className="metric-card-label">Invalid Values</span>
          <span className="metric-card-value">{qualityReport.invalidValues.length}</span>
        </div>
      </div>

      {/* Missing values table */}
      <section className="panel" aria-labelledby="dq-missing">
        <h2 id="dq-missing" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-h2)' }}>
          Missing Values by Column
        </h2>
        <div className="scroll-container">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Column</th>
                <th scope="col">Status</th>
                <th scope="col">Missing Count</th>
                <th scope="col">Missing %</th>
                <th scope="col">Affected Rows</th>
              </tr>
            </thead>
            <tbody>
              {qualityReport.missingByColumn.map((col) => (
                <tr key={col.column}>
                  <td><strong>{col.column}</strong></td>
                  <td>
                    <span className={`ws-badge ${col.missingCount === 0 ? 'ws-badge--clean' : 'ws-badge--warn'}`}>
                      {col.missingCount === 0 ? 'Clean' : 'Missing'}
                    </span>
                  </td>
                  <td>{col.missingCount}</td>
                  <td>{col.missingPct.toFixed(1)}%</td>
                  <td>
                    {col.affectedRows.length === 0
                      ? 'None'
                      : col.affectedRows.slice(0, 12).join(', ') +
                        (col.affectedRows.length > 12 ? ` (+${col.affectedRows.length - 12} more)` : '')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Duplicates & Categories & Invalid values */}
      <div className="ws-grid-2">
        <section className="panel" aria-labelledby="dq-duplicates">
          <h2 id="dq-duplicates" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-h3)' }}>
            Duplicates & Category Consistency
          </h2>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: 'var(--text-sm)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <li>
              <strong>Exact duplicate rows:</strong>{' '}
              {qualityReport.exactDuplicateCount === 0
                ? 'Clean (0 exact duplicate rows).'
                : `${qualityReport.exactDuplicateCount} row(s): ${qualityReport.exactDuplicateRows.join(', ')}`}
            </li>
            <li>
              <strong>Duplicate CustomerIDs (reported separately):</strong>{' '}
              {qualityReport.duplicateIdCount === 0
                ? 'Clean (all CustomerID values are unique).'
                : qualityReport.duplicateIds
                    .map((d) => `ID ${d.id} at rows ${d.rows.join(', ')}`)
                    .join('; ')}
            </li>
            <li>
              <strong>Inconsistent Gender categories:</strong>{' '}
              {qualityReport.inconsistentCategories.length === 0
                ? 'Clean (only canonical Female / Male values).'
                : `${qualityReport.inconsistentCategories.length} row(s): ${qualityReport.inconsistentCategories
                    .slice(0, 8)
                    .map((c) => `Row ${c.rowIndex} ("${c.rawValue}")`)
                    .join(', ')}`}
            </li>
          </ul>
        </section>

        <section className="panel" aria-labelledby="dq-invalid">
          <h2 id="dq-invalid" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-h3)' }}>
            Invalid Value Checks
          </h2>
          {qualityReport.invalidValues.length === 0 ? (
            <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--success)', fontWeight: 600 }}>
              Clean — zero non-numeric, negative, non-integer Age, or out-of-range Spending Score (1–100) values detected.
            </p>
          ) : (
            <div className="scroll-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Row</th>
                    <th scope="col">Column</th>
                    <th scope="col">Raw</th>
                    <th scope="col">Issue</th>
                  </tr>
                </thead>
                <tbody>
                  {qualityReport.invalidValues.slice(0, 20).map((inv, idx) => (
                    <tr key={idx}>
                      <td>{inv.rowIndex}</td>
                      <td>{inv.column}</td>
                      <td><code>{inv.rawValue}</code></td>
                      <td>{inv.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* 1.5 x IQR Outliers */}
      <section className="panel" aria-labelledby="dq-outliers">
        <h2 id="dq-outliers" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-h2)' }}>
          Outlier Analysis (1.5 × IQR Rule)
        </h2>
        <div className="scroll-container">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Feature</th>
                <th scope="col">Status</th>
                <th scope="col">Q1</th>
                <th scope="col">Q3</th>
                <th scope="col">IQR</th>
                <th scope="col">Lower Fence</th>
                <th scope="col">Upper Fence</th>
                <th scope="col">Outliers</th>
                <th scope="col">Affected Rows</th>
              </tr>
            </thead>
            <tbody>
              {qualityReport.outliers.map((o) => (
                <tr key={o.column}>
                  <td><strong>{o.column}</strong></td>
                  <td>
                    <span className={`ws-badge ${o.outlierCount === 0 ? 'ws-badge--clean' : 'ws-badge--warn'}`}>
                      {o.outlierCount === 0 ? 'No outliers' : `${o.outlierCount} flagged`}
                    </span>
                  </td>
                  <td>{o.q1.toFixed(2)}</td>
                  <td>{o.q3.toFixed(2)}</td>
                  <td>{o.iqr.toFixed(2)}</td>
                  <td>{o.lowerFence.toFixed(2)}</td>
                  <td>{o.upperFence.toFixed(2)}</td>
                  <td>{o.outlierCount}</td>
                  <td>
                    {o.affectedRows.length === 0
                      ? 'None'
                      : o.affectedRows
                          .slice(0, 8)
                          .map((row, idx) => `#${row} (${o.outlierValues[idx]})`)
                          .join(', ') +
                        (o.affectedRows.length > 8 ? ` (+${o.affectedRows.length - 8} more)` : '')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel" aria-labelledby="dq-impact">
        <h2 id="dq-impact" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-h3)' }}>
          What These Checks Mean for Modelling
        </h2>
        <ul style={{ margin: 0, paddingLeft: '18px', fontSize: 'var(--text-sm)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {impactNotes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </section>
    </div>
  );
};

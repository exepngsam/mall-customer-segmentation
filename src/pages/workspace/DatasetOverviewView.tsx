import React, { useMemo, useState } from 'react';
import { CANONICAL_COLUMNS, RawRow } from '../../ml/types';
import { useWorkspace } from '../../state/WorkspaceContext';
import { CsvImportPanel } from '../../components/layout/CsvImportPanel';

type SortKey = 'rowIndex' | 'CustomerID' | 'Gender' | 'Age' | 'Annual Income (k$)' | 'Spending Score (1-100)';

export const DatasetOverviewView: React.FC = () => {
  const { rawRows, metadata, preprocessingConfig, setAccessDate } = useWorkspace();
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('rowIndex');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? rawRows.filter(
          (r) =>
            r.CustomerID.toLowerCase().includes(q) ||
            r.Gender.toLowerCase().includes(q) ||
            r.Age.toLowerCase().includes(q) ||
            r['Annual Income (k$)'].toLowerCase().includes(q) ||
            r['Spending Score (1-100)'].toLowerCase().includes(q)
        )
      : rawRows;

    return [...filtered].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortKey === 'rowIndex') return (a.rowIndex - b.rowIndex) * mul;
      if (sortKey === 'Gender') return a.Gender.localeCompare(b.Gender) * mul;
      const na = Number(a[sortKey]);
      const nb = Number(b[sortKey]);
      if (Number.isFinite(na) && Number.isFinite(nb)) {
        return (na - nb) * mul;
      }
      return String(a[sortKey]).localeCompare(String(b[sortKey])) * mul;
    });
  }, [rawRows, search, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows: RawRow[] = filteredAndSorted.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const hasVariantMapping = CANONICAL_COLUMNS.some(
    (c) => metadata.columnMapping[c] !== c
  );

  const ageSelected = preprocessingConfig.selectedFeatures.includes('Age');
  const incSelected = preprocessingConfig.selectedFeatures.includes('Annual Income (k$)');
  const spendSelected = preprocessingConfig.selectedFeatures.includes('Spending Score (1-100)');

  return (
    <div className="ws-section">
      <header className="ws-header">
        <p className="eyebrow">Academic Sections 4.1 – 4.3</p>
        <h1 className="ws-title">Dataset Overview & Framing</h1>
        <p className="lead-copy" style={{ margin: 0 }}>
          Source documentation, attribute classification, raw dataset inspection, and unsupervised
          problem framing.
        </p>
      </header>

      <CsvImportPanel />

      {/* 4.1 Dataset source and overview */}
      <section aria-labelledby="sec-4-1" className="panel">
        <p className="eyebrow" style={{ color: 'var(--orange-text)' }}>
          4.1
        </p>
        <h2 id="sec-4-1" style={{ margin: '4px 0 var(--space-4)', fontSize: 'var(--text-h2)' }}>
          Dataset Source and Overview
        </h2>

        <div className="ws-grid-2" style={{ marginBottom: 'var(--space-5)' }}>
          <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'minmax(110px, 140px) minmax(0, 1fr)', gap: '8px 12px', fontSize: 'var(--text-sm)' }}>
            <dt style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>Dataset Name</dt>
            <dd style={{ margin: 0, overflowWrap: 'anywhere' }}>Mall Customer Segmentation Data</dd>

            <dt style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>Source</dt>
            <dd style={{ margin: 0, overflowWrap: 'anywhere' }}>{metadata.sourceName}</dd>

            <dt style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>URL</dt>
            <dd style={{ margin: 0, overflowWrap: 'anywhere' }}>
              <a
                href="https://www.kaggle.com/datasets/vjchoudhary7/customer-segmentation-tutorial-in-python"
                target="_blank"
                rel="noreferrer"
              >
                kaggle.com/datasets/vjchoudhary7/customer-segmentation-tutorial-in-python
              </a>
            </dd>

            <dt style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>Access Date</dt>
            <dd style={{ margin: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <label htmlFor="access-date-input" className="sr-only">
                Dataset access date
              </label>
              <input
                id="access-date-input"
                type="date"
                className="ws-input"
                value={metadata.accessDate}
                onChange={(e) => setAccessDate(e.target.value)}
              />
              <span style={{ color: 'var(--text-secondary)' }}>
                {metadata.accessDate ? metadata.accessDate : 'Not recorded'}
              </span>
            </dd>
          </dl>

          <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'minmax(110px, 140px) minmax(0, 1fr)', gap: '8px 12px', fontSize: 'var(--text-sm)' }}>
            <dt style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>Purpose</dt>
            <dd style={{ margin: 0 }}>
              Understand customer behaviour and segment shoppers by demographic and spending metrics
              to inform marketing hypotheses.
            </dd>

            <dt style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>Records / Features</dt>
            <dd style={{ margin: 0 }} className="tabular-nums">
              {metadata.rowCount} records · {metadata.columnCount} raw attributes
            </dd>

            <dt style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>File Format</dt>
            <dd style={{ margin: 0 }}>CSV (UTF-8 comma-separated)</dd>

            <dt style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>Availability</dt>
            <dd style={{ margin: 0 }}>
              Publicly available on Kaggle for educational & research purposes ({metadata.isSample ? 'currently showing Sample Data fallback' : 'loaded locally'}).
            </dd>
          </dl>
        </div>

        {/* Column mapping notice */}
        <div
          className="surface-card"
          style={{ marginBottom: 'var(--space-5)', padding: 'var(--space-4)' }}
        >
          <span className="eyebrow">
            Active Column Mapping {hasVariantMapping ? '(Header variants mapped)' : '(Canonical headers)'}
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', marginTop: 8, fontSize: 'var(--text-sm)' }}>
            {CANONICAL_COLUMNS.map((col) => (
              <span key={col} style={{ padding: '4px 8px', background: 'var(--bg-panel)', borderRadius: 4 }}>
                <code>{metadata.columnMapping[col]}</code> → <strong>{col}</strong>
              </span>
            ))}
          </div>
        </div>

        {/* Summary cards */}
        <div className="ws-grid-cards" style={{ marginBottom: 'var(--space-5)' }}>
          <div className="metric-card">
            <span className="metric-card-label">Customers</span>
            <span className="metric-card-value">{metadata.rowCount}</span>
          </div>
          <div className="metric-card">
            <span className="metric-card-label">Attributes</span>
            <span className="metric-card-value">5</span>
          </div>
          <div className="metric-card">
            <span className="metric-card-label">Numerical</span>
            <span className="metric-card-value">3</span>
          </div>
          <div className="metric-card">
            <span className="metric-card-label">Categorical</span>
            <span className="metric-card-value">1</span>
          </div>
          <div className="metric-card">
            <span className="metric-card-label">Identifier</span>
            <span className="metric-card-value">1</span>
          </div>
        </div>

        {/* Searchable, sortable, paginated preview table */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 'var(--space-3)',
            marginBottom: 'var(--space-3)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2)', flex: '1 1 240px', maxWidth: '100%' }}>
            <label htmlFor="preview-search" className="ws-label">
              Search rows
            </label>
            <input
              id="preview-search"
              type="search"
              className="ws-input"
              style={{ flex: '1 1 180px', minWidth: 0 }}
              placeholder="Filter by ID, Gender, Age, Income…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <span className="font-ui tabular-nums" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            Showing {pageRows.length} of {filteredAndSorted.length} matching records
          </span>
        </div>

        <div className="scroll-container">
          <table className="data-table">
            <thead>
              <tr>
                {(
                  [
                    ['rowIndex', 'Row'],
                    ['CustomerID', 'CustomerID'],
                    ['Gender', 'Gender'],
                    ['Age', 'Age'],
                    ['Annual Income (k$)', 'Annual Income (k$)'],
                    ['Spending Score (1-100)', 'Spending Score (1-100)'],
                  ] as Array<[SortKey, string]>
                ).map(([key, label]) => (
                  <th
                    key={key}
                    scope="col"
                    aria-sort={
                      sortKey === key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'
                    }
                  >
                    <button
                      type="button"
                      className="table-sort-btn"
                      onClick={() => toggleSort(key)}
                    >
                      <span>{label}</span>
                      <span aria-hidden="true">
                        {sortKey === key ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                      </span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => (
                <tr key={row.rowIndex}>
                  <td>{row.rowIndex}</td>
                  <td>{row.CustomerID}</td>
                  <td>{row.Gender}</td>
                  <td>{row.Age}</td>
                  <td>{row['Annual Income (k$)']}</td>
                  <td>{row['Spending Score (1-100)']}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 'var(--space-3)',
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <span className="font-ui tabular-nums" style={{ fontSize: 'var(--text-sm)' }}>
            Page {safePage} of {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </button>
        </div>
      </section>

      {/* 4.2 Attributes and feature description */}
      <section aria-labelledby="sec-4-2" className="panel">
        <p className="eyebrow" style={{ color: 'var(--orange-text)' }}>
          4.2
        </p>
        <h2 id="sec-4-2" style={{ margin: '4px 0 var(--space-4)', fontSize: 'var(--text-h2)' }}>
          Attributes and Feature Description
        </h2>

        <div className="scroll-container">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Feature</th>
                <th scope="col">Data Type</th>
                <th scope="col">Description</th>
                <th scope="col">Category</th>
                <th scope="col">Used for Clustering?</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>CustomerID</strong></td>
                <td>Integer</td>
                <td>Unique customer identifier assigned to each record</td>
                <td>Identifier</td>
                <td>
                  <span className="ws-badge ws-badge--error">Never</span>
                </td>
              </tr>
              <tr>
                <td><strong>Gender</strong></td>
                <td>Categorical</td>
                <td>Customer gender (Female / Male)</td>
                <td>Demographic</td>
                <td>
                  Optional, off by default (currently:{' '}
                  <strong>
                    {preprocessingConfig.genderEncoding === 'none'
                      ? 'Excluded'
                      : `${preprocessingConfig.genderEncoding} encoded`}
                  </strong>
                  )
                </td>
              </tr>
              <tr>
                <td><strong>Age</strong></td>
                <td>Integer</td>
                <td>Age of the customer in years</td>
                <td>Demographic</td>
                <td>
                  Optional (currently: <strong>{ageSelected ? 'Included' : 'Excluded'}</strong>)
                </td>
              </tr>
              <tr>
                <td><strong>Annual Income (k$)</strong></td>
                <td>Numerical</td>
                <td>Annual income in thousands of dollars</td>
                <td>Financial</td>
                <td>
                  Yes (currently: <strong>{incSelected ? 'Included' : 'Excluded'}</strong>)
                </td>
              </tr>
              <tr>
                <td><strong>Spending Score (1-100)</strong></td>
                <td>Numerical</td>
                <td>Mall-assigned behavioural spending score on a 1–100 scale</td>
                <td>Behavioural</td>
                <td>
                  Yes (currently: <strong>{spendSelected ? 'Included' : 'Excluded'}</strong>)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 4.3 Target variable */}
      <section aria-labelledby="sec-4-3" className="panel">
        <p className="eyebrow" style={{ color: 'var(--orange-text)' }}>
          4.3
        </p>
        <h2 id="sec-4-3" style={{ margin: '4px 0 var(--space-4)', fontSize: 'var(--text-h2)' }}>
          Target Variable Identification & Unsupervised Framing
        </h2>

        <div className="ws-grid-2">
          <div className="surface-card">
            <span className="eyebrow">Original Dataset Features</span>
            <h3 style={{ margin: '6px 0 var(--space-2)' }}>No Predefined Target Variable</h3>
            <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
              There is no ground-truth label or dependent target variable in the raw CSV.
              Customer segmentation is formulated as <strong>unsupervised learning</strong>:
              algorithms discover structure directly from distances in scaled feature space rather
              than fitting against known historical outcomes.
            </p>
            <ul style={{ margin: '12px 0 0', paddingLeft: '18px', fontSize: 'var(--text-sm)' }}>
              <li><strong>K-Means</strong> partitions observations into <em>k</em> spherical groups by minimizing within-cluster sum of squares (WCSS) around centroids.</li>
              <li><strong>Hierarchical Clustering</strong> constructs a bottom-up similarity tree (dendrogram) merging closest pairs step by step under a chosen linkage criterion.</li>
            </ul>
          </div>

          <div className="surface-card" style={{ borderLeft: '4px solid var(--accent-orange)' }}>
            <span className="eyebrow" style={{ color: 'var(--orange-text)' }}>
              Generated Analytical Output
            </span>
            <h3 style={{ margin: '6px 0 var(--space-2)' }}>Derived Cluster Labels</h3>
            <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
              Cluster assignments (<code>Cluster 0 … Cluster k−1</code>) are{' '}
              <strong>outputs generated by clustering</strong>, not inputs from the raw file.
              These generated labels feed downstream customer profiling (§9), internal geometric
              evaluation (§8), and testable marketing hypotheses (§10).
            </p>
            <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <span className="ws-badge ws-badge--clean">Input: Gender, Age, Income, Score</span>
              <span className="ws-badge ws-badge--accent">Output: Cluster Label</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

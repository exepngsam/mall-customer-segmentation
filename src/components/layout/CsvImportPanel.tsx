import React, { useEffect, useRef, useState } from 'react';
import { CANONICAL_COLUMNS, ColumnMapping } from '../../ml/types';
import { isCompleteMapping } from '../../ml/csvLoader';
import { useWorkspace } from '../../state/WorkspaceContext';

export const CsvImportPanel: React.FC = () => {
  const {
    metadata,
    parseError,
    pendingMapping,
    importCsvFile,
    confirmManualMapping,
    cancelManualMapping,
    clearParseError,
    resetToDefault,
  } = useWorkspace();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [draftMapping, setDraftMapping] = useState<Partial<ColumnMapping>>({});

  useEffect(() => {
    if (pendingMapping) {
      setDraftMapping(pendingMapping.suggestedMapping);
    }
  }, [pendingMapping]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void importCsvFile(file);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div
        className={`dropzone ${dragOver ? 'is-dragover' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <div>
          <span className="eyebrow">Client-side CSV Import</span>
          <p style={{ margin: '4px 0 0', fontWeight: 600 }}>
            Drop <code>Mall_Customers.csv</code> here or choose a CSV file from disk
          </p>
          <p style={{ margin: '4px 0 0', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
            Active file: <strong>{metadata.fileName}</strong>{' '}
            ({metadata.isSample ? 'Seeded sample' : 'Real / uploaded CSV'}). Uploaded data never
            leaves your browser.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            aria-label="Upload customer CSV file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void importCsvFile(file);
              }
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            Select CSV File
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => void resetToDefault()}>
            Reset to Default
          </button>
        </div>
      </div>

      {parseError && (
        <div
          role="alert"
          className="surface-card"
          style={{
            borderColor: 'var(--danger)',
            backgroundColor: '#FFF5F5',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 'var(--space-3)',
          }}
        >
          <div>
            <strong style={{ color: 'var(--danger)' }}>CSV Import Issue: </strong>
            <span>{parseError.error}</span>
            {parseError.nextStep && (
              <p style={{ margin: '4px 0 0', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                Next step: {parseError.nextStep}
              </p>
            )}
          </div>
          <button type="button" className="btn btn-secondary" onClick={clearParseError}>
            Dismiss
          </button>
        </div>
      )}

      {pendingMapping && (
        <div className="panel" role="region" aria-label="Map CSV columns">
          <p className="eyebrow">Manual Column Mapping Required</p>
          <h3 style={{ margin: '4px 0 var(--space-2)' }}>
            Map headers from {pendingMapping.fileName}
          </h3>
          <p style={{ margin: '0 0 var(--space-4)', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
            Match each required attribute to a distinct column header from your CSV file.
          </p>

          <div className="ws-grid-cards">
            {CANONICAL_COLUMNS.map((canonical) => (
              <div key={canonical} className="ws-control-group">
                <label className="ws-label" htmlFor={`map-${canonical}`}>
                  {canonical}
                </label>
                <select
                  id={`map-${canonical}`}
                  className="ws-select"
                  value={draftMapping[canonical] ?? ''}
                  onChange={(e) =>
                    setDraftMapping((prev) => ({ ...prev, [canonical]: e.target.value }))
                  }
                >
                  <option value="">— Select CSV column —</option>
                  {pendingMapping.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
            <button
              type="button"
              className="btn btn-accent"
              disabled={!isCompleteMapping(draftMapping)}
              onClick={() => {
                if (isCompleteMapping(draftMapping)) {
                  confirmManualMapping(draftMapping);
                }
              }}
            >
              Apply Column Mapping
            </button>
            <button type="button" className="btn btn-secondary" onClick={cancelManualMapping}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

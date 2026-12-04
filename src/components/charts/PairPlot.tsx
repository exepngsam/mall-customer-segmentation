import React, { useMemo, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { NUMERICAL_FEATURES, PreprocessedRecord } from '../../ml/types';
import { useContainerWidth } from '../../hooks/useContainerWidth';

const SHORT_LABELS: Record<string, string> = {
  Age: 'Age (yrs)',
  'Annual Income (k$)': 'Income (k$)',
  'Spending Score (1-100)': 'Score (1–100)',
};

export const PairPlot: React.FC<{ records: PreprocessedRecord[] }> = ({ records }) => {
  const { ref, width } = useContainerWidth(640, 220);
  const [hovered, setHovered] = useState<PreprocessedRecord | null>(null);

  const size = Math.min(680, Math.max(220, width));
  const margin = { top: 14, right: 14, bottom: 48, left: 60 };
  const gap = 14;
  const gridDim = size - margin.left - margin.right;
  const cell = Math.max(58, (gridDim - gap * 2) / 3);
  const totalHeight = margin.top + cell * 3 + gap * 2 + margin.bottom;

  const scales = useMemo(() => {
    return NUMERICAL_FEATURES.map((f) => {
      const vals = records.map((r) => r[f]);
      const min = vals.length ? Math.min(...vals) : 0;
      const max = vals.length ? Math.max(...vals) : 100;
      const pad = Math.max(1, (max - min) * 0.08);
      return {
        feature: f,
        domain: [min - pad, max + pad] as [number, number],
      };
    });
  }, [records]);

  if (records.length === 0) {
    return <p style={{ color: 'var(--text-secondary)' }}>No records to display in pair plot.</p>;
  }

  return (
    <div ref={ref}>
      <svg
        width={size}
        height={totalHeight}
        viewBox={`0 0 ${size} ${totalHeight}`}
        role="img"
        aria-label="3 by 3 pair plot of Age, Annual Income, and Spending Score coloured by Gender."
        style={{ maxWidth: '100%', height: 'auto' }}
      >
        {NUMERICAL_FEATURES.map((rowFeat, rIdx) =>
          NUMERICAL_FEATURES.map((colFeat, cIdx) => {
            const ox = margin.left + cIdx * (cell + gap);
            const oy = margin.top + rIdx * (cell + gap);
            const xSc = scaleLinear().domain(scales[cIdx].domain).range([4, cell - 4]);
            const ySc = scaleLinear().domain(scales[rIdx].domain).range([cell - 4, 4]);

            if (rIdx === cIdx) {
              // Diagonal histogram
              const vals = records.map((rec) => rec[rowFeat]);
              const [dMin, dMax] = scales[cIdx].domain;
              const bins = 8;
              const step = (dMax - dMin) / bins || 1;
              const counts = new Array(bins).fill(0);
              for (const v of vals) {
                const bi = Math.min(bins - 1, Math.max(0, Math.floor((v - dMin) / step)));
                counts[bi]++;
              }
              const maxC = Math.max(1, ...counts);
              const hSc = scaleLinear().domain([0, maxC]).range([0, cell - 10]);

              return (
                <g key={`${rIdx}-${cIdx}`} transform={`translate(${ox}, ${oy})`}>
                  <rect width={cell} height={cell} fill="#F4F2EE" stroke="rgba(23,23,23,0.16)" />
                  {counts.map((cnt, bi) => {
                    const bx = xSc(dMin + bi * step);
                    const bw = Math.max(2, xSc(dMin + (bi + 1) * step) - bx - 1);
                    const bh = hSc(cnt);
                    return (
                      <rect
                        key={bi}
                        x={bx}
                        y={cell - 4 - bh}
                        width={bw}
                        height={bh}
                        fill="#5F5B55"
                        fillOpacity={0.75}
                      />
                    );
                  })}
                  {rIdx === 2 && (
                    <text x={cell / 2} y={cell + 18} textAnchor="middle" fontSize={10} fontWeight={600} fill="#171717">
                      {SHORT_LABELS[colFeat]}
                    </text>
                  )}
                  {cIdx === 0 && (
                    <text
                      x={-8}
                      y={cell / 2}
                      textAnchor="end"
                      dominantBaseline="middle"
                      fontSize={10}
                      fontWeight={600}
                      fill="#171717"
                    >
                      {SHORT_LABELS[rowFeat]}
                    </text>
                  )}
                </g>
              );
            }

            // Off-diagonal scatter
            return (
              <g key={`${rIdx}-${cIdx}`} transform={`translate(${ox}, ${oy})`}>
                <rect width={cell} height={cell} fill="#FFFFFF" stroke="rgba(23,23,23,0.16)" />
                {records.map((rec, idx) => (
                  <circle
                    key={idx}
                    tabIndex={0}
                    role="button"
                    aria-label={`Customer ${rec.CustomerID ?? idx + 1}, ${rec.Gender}, ${colFeat} ${rec[colFeat]}, ${rowFeat} ${rec[rowFeat]}`}
                    cx={xSc(rec[colFeat])}
                    cy={ySc(rec[rowFeat])}
                    r={2.5}
                    fill={rec.Gender === 'Female' ? '#8E4A5C' : '#2B5B6C'}
                    fillOpacity={0.78}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHovered(rec)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered(rec)}
                    onBlur={() => setHovered(null)}
                  />
                ))}
                {rIdx === 2 && (
                  <text x={cell / 2} y={cell + 18} textAnchor="middle" fontSize={10} fontWeight={600} fill="#171717">
                    {SHORT_LABELS[colFeat]}
                  </text>
                )}
                {cIdx === 0 && (
                  <text
                    x={-8}
                    y={cell / 2}
                    textAnchor="end"
                    dominantBaseline="middle"
                    fontSize={10}
                    fontWeight={600}
                    fill="#171717"
                  >
                    {SHORT_LABELS[rowFeat]}
                  </text>
                )}
              </g>
            );
          })
        )}
      </svg>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 'var(--space-2)',
          fontSize: 'var(--text-xs)',
          fontFamily: 'var(--font-ui)',
          marginTop: '4px',
        }}
      >
        <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: '#8E4A5C' }} />
            Female
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: '#2B5B6C' }} />
            Male
          </span>
        </div>
        {hovered && (
          <span role="status" className="tabular-nums" style={{ fontWeight: 700 }}>
            Customer #{hovered.CustomerID ?? hovered.rowIndex}: {hovered.Gender}, Age {hovered.Age},
            Income {hovered['Annual Income (k$)']} k$, Score {hovered['Spending Score (1-100)']}
          </span>
        )}
      </div>
    </div>
  );
};

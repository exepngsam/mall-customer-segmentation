import React, { useState } from 'react';
import { scaleBand, scaleLinear } from 'd3-scale';
import { CorrelationMatrix } from '../../ml/types';
import { useContainerWidth } from '../../hooks/useContainerWidth';

export const CorrelationHeatmap: React.FC<{ correlation: CorrelationMatrix }> = ({
  correlation,
}) => {
  const { ref, width } = useContainerWidth(420, 220);
  const [hovered, setHovered] = useState<{ a: string; b: string; r: number } | null>(null);

  const chartSize = Math.min(380, Math.max(220, width - 12));
  const margin = { top: 20, right: 16, bottom: 88, left: 130 };
  const plotW = Math.max(120, chartSize - margin.left - margin.right);
  const plotH = plotW;
  const totalH = margin.top + plotH + margin.bottom;

  const shortNames: Record<string, string> = {
    Age: 'Age (yrs)',
    'Annual Income (k$)': 'Income (k$)',
    'Spending Score (1-100)': 'Spending (1–100)',
  };

  const labels = correlation.features.map((f) => shortNames[f] ?? f);
  const band = scaleBand<string>().domain(labels).range([0, plotW]).padding(0.06);

  const colorScale = scaleLinear<string>()
    .domain([-1, 0, 1])
    .range(['#2B5B6C', '#F4F2EE', '#FF5A1F']);

  return (
    <div ref={ref}>
      <svg
        width={chartSize}
        height={totalH}
        viewBox={`0 0 ${chartSize} ${totalH}`}
        role="img"
        aria-label="3 by 3 Pearson correlation heatmap for Age, Annual Income, and Spending Score."
        style={{ maxWidth: '100%', height: 'auto' }}
      >
        <g transform={`translate(${margin.left}, ${margin.top})`}>
          {correlation.features.map((rowF, i) =>
            correlation.features.map((colF, j) => {
              const r = correlation.matrix[i][j];
              const rowLabel = labels[i];
              const colLabel = labels[j];
              const x = band(colLabel) ?? 0;
              const y = band(rowLabel) ?? 0;
              const cell = band.bandwidth();
              const isHigh = i !== j && Math.abs(r) >= 0.7;
              const darkBg = Math.abs(r) > 0.65 && r < 0;
              return (
                <g
                  key={`${i}-${j}`}
                  tabIndex={0}
                  role="button"
                  aria-label={`${rowF} versus ${colF}: Pearson r equals ${r.toFixed(3)}`}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHovered({ a: rowF, b: colF, r })}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered({ a: rowF, b: colF, r })}
                  onBlur={() => setHovered(null)}
                >
                  <rect
                    x={x}
                    y={y}
                    width={cell}
                    height={cell}
                    rx={3}
                    fill={colorScale(r)}
                    stroke={isHigh ? '#A8360C' : 'rgba(23,23,23,0.16)'}
                    strokeWidth={isHigh ? 2 : 1}
                  />
                  <text
                    x={x + cell / 2}
                    y={y + cell / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={12}
                    fontWeight={700}
                    fill={darkBg ? '#FFFFFF' : '#171717'}
                    className="tabular-nums"
                  >
                    {r.toFixed(2)}
                  </text>
                </g>
              );
            })
          )}

          {/* Row labels */}
          {labels.map((lbl) => (
            <text
              key={`r-${lbl}`}
              x={-10}
              y={(band(lbl) ?? 0) + band.bandwidth() / 2}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize={11}
              fontWeight={600}
              fill="#171717"
            >
              {lbl}
            </text>
          ))}

          {/* Col labels */}
          {labels.map((lbl) => (
            <text
              key={`c-${lbl}`}
              transform={`translate(${(band(lbl) ?? 0) + band.bandwidth() / 2}, ${plotH + 12}) rotate(-28)`}
              textAnchor="end"
              fontSize={11}
              fontWeight={600}
              fill="#171717"
            >
              {lbl}
            </text>
          ))}
        </g>
      </svg>

      {hovered && (
        <div role="status" className="font-ui tabular-nums" style={{ fontSize: 'var(--text-xs)', fontWeight: 700 }}>
          {hovered.a} × {hovered.b}: r = {hovered.r.toFixed(4)}
          {hovered.a !== hovered.b && Math.abs(hovered.r) >= 0.7 ? ' (|r| >= 0.70 multicollinearity flag)' : ''}
        </div>
      )}
    </div>
  );
};

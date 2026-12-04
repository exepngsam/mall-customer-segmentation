import React, { useMemo, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { line } from 'd3-shape';
import { KMeansSweepPoint } from '../../ml/types';
import { useContainerWidth } from '../../hooks/useContainerWidth';

interface ElbowSilhouetteChartProps {
  sweep: KMeansSweepPoint[];
  selectedK: number;
  suggestedK: number;
  mode: 'elbow' | 'silhouette';
  onSelectK?: (k: number) => void;
}

export const ElbowSilhouetteChart: React.FC<ElbowSilhouetteChartProps> = ({
  sweep,
  selectedK,
  suggestedK,
  mode,
  onSelectK,
}) => {
  const { ref, width } = useContainerWidth(440, 220);
  const [hoveredK, setHoveredK] = useState<number | null>(null);

  const height = Math.round(Math.min(300, Math.max(220, width * 0.56)));
  const margin = { top: 24, right: 20, bottom: 44, left: 56 };
  const innerW = Math.max(130, width - margin.left - margin.right);
  const innerH = Math.max(110, height - margin.top - margin.bottom);

  const points = useMemo(() => {
    if (mode === 'elbow') {
      return sweep.map((s) => ({ k: s.k, val: s.wcss }));
    }
    return sweep
      .filter((s): s is KMeansSweepPoint & { silhouette: number } => s.silhouette !== null)
      .map((s) => ({ k: s.k, val: s.silhouette }));
  }, [sweep, mode]);

  const { xScale, yScale, pathD } = useMemo(() => {
    if (points.length === 0) {
      return {
        xScale: scaleLinear().domain([1, 2]).range([margin.left, margin.left + innerW]),
        yScale: scaleLinear().domain([0, 1]).range([margin.top + innerH, margin.top]),
        pathD: '',
      };
    }

    const ks = points.map((p) => p.k);
    const vals = points.map((p) => p.val);
    const minK = Math.min(...ks);
    const maxK = Math.max(...ks);
    const minV = mode === 'elbow' ? 0 : Math.min(0, ...vals);
    const maxV = Math.max(...vals);
    const padV = mode === 'elbow' ? maxV * 0.08 : Math.max(0.05, (maxV - minV) * 0.12);

    const xSc = scaleLinear()
      .domain([minK, maxK === minK ? minK + 1 : maxK])
      .range([margin.left, margin.left + innerW]);

    const ySc = scaleLinear()
      .domain([minV, maxV + padV])
      .nice()
      .range([margin.top + innerH, margin.top]);

    const lineGen = line<{ k: number; val: number }>()
      .x((d) => xSc(d.k))
      .y((d) => ySc(d.val));

    return {
      xScale: xSc,
      yScale: ySc,
      pathD: lineGen(points) ?? '',
    };
  }, [points, mode, innerW, innerH, margin.left, margin.top]);

  if (points.length === 0) {
    return <p style={{ color: 'var(--text-secondary)' }}>No sweep values computed.</p>;
  }

  const activePoint = points.find((p) => p.k === (hoveredK ?? selectedK));

  return (
    <div ref={ref}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={
          mode === 'elbow'
            ? `WCSS Elbow curve for k from 1 to ${points[points.length - 1]?.k}.`
            : `Mean Silhouette curve for k from 2 to ${points[points.length - 1]?.k}; highest at k equals ${suggestedK}.`
        }
        style={{ width: '100%', height: 'auto' }}
      >
        {yScale.ticks(4).map((t) => (
          <g key={`y-${t}`}>
            <line
              x1={margin.left}
              x2={margin.left + innerW}
              y1={yScale(t)}
              y2={yScale(t)}
              stroke="rgba(23,23,23,0.08)"
            />
            <text
              x={margin.left - 8}
              y={yScale(t)}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize={11}
              fill="#5F5B55"
              className="tabular-nums"
            >
              {mode === 'elbow' ? Math.round(t) : t.toFixed(2)}
            </text>
          </g>
        ))}

        {/* Suggested k vertical marker */}
        {suggestedK >= points[0].k && (
          <line
            x1={xScale(suggestedK)}
            x2={xScale(suggestedK)}
            y1={margin.top}
            y2={margin.top + innerH}
            stroke="#3F6B4F"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
        )}

        {/* Selected k vertical marker */}
        {selectedK >= points[0].k && (
          <line
            x1={xScale(selectedK)}
            x2={xScale(selectedK)}
            y1={margin.top}
            y2={margin.top + innerH}
            stroke="#FF5A1F"
            strokeWidth={1.8}
          />
        )}

        <path d={pathD} fill="none" stroke="#171717" strokeWidth={2.2} />

        {points.map((p) => {
          const isSelected = p.k === selectedK;
          const isSuggested = p.k === suggestedK;
          const isHovered = p.k === hoveredK;
          const clickable = p.k >= 2 && Boolean(onSelectK);
          return (
            <g
              key={p.k}
              tabIndex={0}
              role="button"
              aria-label={`k = ${p.k}, ${mode === 'elbow' ? `WCSS ${p.val.toFixed(2)}` : `Silhouette ${p.val.toFixed(4)}`}${isSuggested ? ' (suggested best silhouette)' : ''}`}
              style={{ cursor: clickable ? 'pointer' : 'default' }}
              onMouseEnter={() => setHoveredK(p.k)}
              onMouseLeave={() => setHoveredK(null)}
              onFocus={() => setHoveredK(p.k)}
              onBlur={() => setHoveredK(null)}
              onClick={() => {
                if (p.k >= 2 && onSelectK) onSelectK(p.k);
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && p.k >= 2 && onSelectK) {
                  e.preventDefault();
                  onSelectK(p.k);
                }
              }}
            >
              <circle
                cx={xScale(p.k)}
                cy={yScale(p.val)}
                r={isSelected || isHovered ? 6.2 : 4.5}
                fill={isSelected ? '#FF5A1F' : isSuggested ? '#3F6B4F' : '#FFFFFF'}
                stroke="#171717"
                strokeWidth={1.6}
              />
              <text
                x={xScale(p.k)}
                y={margin.top + innerH + 16}
                textAnchor="middle"
                fontSize={11}
                fontWeight={isSelected ? 700 : 400}
                fill="#171717"
                className="tabular-nums"
              >
                {p.k}
              </text>
            </g>
          );
        })}

        <text
          x={margin.left + innerW / 2}
          y={height - 6}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill="#171717"
        >
          Number of Clusters (k)
        </text>
        <text
          transform={`translate(14, ${margin.top + innerH / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill="#171717"
        >
          {mode === 'elbow' ? 'WCSS (scaled units)' : 'Mean Silhouette'}
        </text>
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
        className="tabular-nums"
      >
        <span>
          <strong style={{ color: 'var(--success)' }}>-- Suggested k={suggestedK}</strong> ·{' '}
          <strong style={{ color: 'var(--orange-text)' }}>Active k={selectedK}</strong>
        </span>
        {activePoint && (
          <span role="status" style={{ fontWeight: 700 }}>
            k={activePoint.k}: {mode === 'elbow' ? `WCSS ${activePoint.val.toFixed(2)}` : `Silhouette ${activePoint.val.toFixed(4)}`}
          </span>
        )}
      </div>
    </div>
  );
};

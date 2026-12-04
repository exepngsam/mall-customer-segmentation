import React, { useMemo, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { useContainerWidth } from '../../hooks/useContainerWidth';

interface HistogramChartProps {
  values: number[];
  xLabel: string;
  binCount?: number;
  mean: number;
  median: number;
  barColor?: string;
}

interface BinItem {
  x0: number;
  x1: number;
  count: number;
}

export const HistogramChart: React.FC<HistogramChartProps> = ({
  values,
  xLabel,
  binCount = 10,
  mean,
  median,
  barColor = '#2B5B6C',
}) => {
  const { ref, width } = useContainerWidth(420, 240);
  const [activeBin, setActiveBin] = useState<BinItem | null>(null);

  const height = Math.round(Math.min(300, Math.max(220, width * 0.56)));
  const margin = { top: 24, right: 16, bottom: 44, left: 42 };
  const innerW = Math.max(120, width - margin.left - margin.right);
  const innerH = Math.max(110, height - margin.top - margin.bottom);

  const { bins, xScale, yScale, maxCount } = useMemo(() => {
    if (values.length === 0) {
      return {
        bins: [] as BinItem[],
        xScale: scaleLinear().domain([0, 1]).range([margin.left, margin.left + innerW]),
        yScale: scaleLinear().domain([0, 1]).range([margin.top + innerH, margin.top]),
        maxCount: 0,
      };
    }

    const minV = Math.min(...values);
    const maxV = Math.max(...values);
    const span = maxV === minV ? 1 : maxV - minV;
    const step = span / binCount;

    const buckets: BinItem[] = Array.from({ length: binCount }, (_, i) => ({
      x0: minV + i * step,
      x1: minV + (i + 1) * step,
      count: 0,
    }));

    for (const v of values) {
      const idx = Math.min(binCount - 1, Math.max(0, Math.floor((v - minV) / step)));
      buckets[idx].count++;
    }

    const maxC = Math.max(1, ...buckets.map((b) => b.count));
    const xs = scaleLinear()
      .domain([minV, maxV === minV ? minV + 1 : maxV])
      .range([margin.left, margin.left + innerW]);
    const ys = scaleLinear()
      .domain([0, maxC])
      .nice()
      .range([margin.top + innerH, margin.top]);

    return { bins: buckets, xScale: xs, yScale: ys, maxCount: maxC };
  }, [values, binCount, innerW, innerH, margin.left, margin.top]);

  if (values.length === 0) {
    return <p style={{ color: 'var(--text-secondary)' }}>No data to display.</p>;
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Histogram of ${xLabel} across ${values.length} records. Mean ${mean.toFixed(1)}, median ${median.toFixed(1)}, peak bin count ${maxCount}.`}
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
              x={margin.left - 6}
              y={yScale(t)}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize={11}
              fill="#5F5B55"
              className="tabular-nums"
            >
              {t}
            </text>
          </g>
        ))}

        {xScale.ticks(5).map((t) => (
          <text
            key={`x-${t}`}
            x={xScale(t)}
            y={margin.top + innerH + 16}
            textAnchor="middle"
            fontSize={11}
            fill="#5F5B55"
            className="tabular-nums"
          >
            {t}
          </text>
        ))}

        {bins.map((b, idx) => {
          const x = xScale(b.x0) + 1;
          const w = Math.max(2, xScale(b.x1) - xScale(b.x0) - 2);
          const y = yScale(b.count);
          const h = margin.top + innerH - y;
          const isActive = activeBin === b;
          return (
            <rect
              key={idx}
              tabIndex={0}
              role="button"
              aria-label={`Range ${b.x0.toFixed(1)} to ${b.x1.toFixed(1)}: ${b.count} customers`}
              x={x}
              y={y}
              width={w}
              height={h}
              fill={isActive ? '#FF5A1F' : barColor}
              stroke="#FFFFFF"
              strokeWidth={0.8}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setActiveBin(b)}
              onMouseLeave={() => setActiveBin(null)}
              onFocus={() => setActiveBin(b)}
              onBlur={() => setActiveBin(null)}
              onClick={() => setActiveBin(isActive ? null : b)}
            />
          );
        })}

        {/* Mean & Median reference markers */}
        <line
          x1={xScale(mean)}
          x2={xScale(mean)}
          y1={margin.top}
          y2={margin.top + innerH}
          stroke="#A8360C"
          strokeWidth={1.8}
          strokeDasharray="4 3"
        />
        <line
          x1={xScale(median)}
          x2={xScale(median)}
          y1={margin.top}
          y2={margin.top + innerH}
          stroke="#171717"
          strokeWidth={1.5}
          strokeDasharray="2 2"
        />

        <text
          x={margin.left + innerW / 2}
          y={height - 6}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill="#171717"
        >
          {xLabel}
        </text>
        <text
          transform={`translate(13, ${margin.top + innerH / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill="#171717"
        >
          Count (customers)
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
          color: 'var(--text-secondary)',
          marginTop: '4px',
        }}
        className="tabular-nums"
      >
        <span>
          <strong style={{ color: 'var(--orange-text)' }}>-- Mean:</strong> {mean.toFixed(1)} ·{' '}
          <strong style={{ color: 'var(--ink)' }}>·· Median:</strong> {median.toFixed(1)}
        </span>
        {activeBin && (
          <span role="status" style={{ color: 'var(--ink)', fontWeight: 700 }}>
            Bin [{activeBin.x0.toFixed(1)}, {activeBin.x1.toFixed(1)}): {activeBin.count} customers
          </span>
        )}
      </div>
    </div>
  );
};

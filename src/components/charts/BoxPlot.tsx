import React, { useMemo, useState } from 'react';
import { scaleBand, scaleLinear } from 'd3-scale';
import { useContainerWidth } from '../../hooks/useContainerWidth';
import { quantileLinear } from '../../ml/stats';

export interface BoxPlotSeries {
  label: string;
  values: number[];
  color: string;
}

interface BoxStats {
  label: string;
  color: string;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  whiskerLow: number;
  whiskerHigh: number;
  outliers: number[];
}

export const BoxPlot: React.FC<{ series: BoxPlotSeries[]; yLabel?: string }> = ({
  series,
  yLabel = 'Feature Value (original units)',
}) => {
  const { ref, width } = useContainerWidth(460, 220);
  const [active, setActive] = useState<BoxStats | null>(null);

  const height = Math.round(Math.min(320, Math.max(240, width * 0.56)));
  const margin = { top: 22, right: 16, bottom: 44, left: 48 };
  const innerW = Math.max(140, width - margin.left - margin.right);
  const innerH = Math.max(120, height - margin.top - margin.bottom);

  const { boxes, yScale } = useMemo(() => {
    const computed: BoxStats[] = series.map((s) => {
      const sorted = [...s.values].sort((a, b) => a - b);
      if (sorted.length === 0) {
        return {
          label: s.label,
          color: s.color,
          min: 0,
          q1: 0,
          median: 0,
          q3: 0,
          max: 0,
          whiskerLow: 0,
          whiskerHigh: 0,
          outliers: [],
        };
      }
      const q1 = quantileLinear(sorted, 0.25);
      const median = quantileLinear(sorted, 0.5);
      const q3 = quantileLinear(sorted, 0.75);
      const iqr = q3 - q1;
      const loFence = q1 - 1.5 * iqr;
      const hiFence = q3 + 1.5 * iqr;
      const inside = sorted.filter((v) => v >= loFence && v <= hiFence);
      const outliers = sorted.filter((v) => v < loFence || v > hiFence);
      return {
        label: s.label,
        color: s.color,
        min: sorted[0],
        q1,
        median,
        q3,
        max: sorted[sorted.length - 1],
        whiskerLow: inside[0] ?? sorted[0],
        whiskerHigh: inside[inside.length - 1] ?? sorted[sorted.length - 1],
        outliers,
      };
    });

    const allVals = computed.flatMap((b) => [b.min, b.max]);
    const minY = allVals.length ? Math.min(0, ...allVals) : 0;
    const maxY = allVals.length ? Math.max(100, ...allVals) : 100;
    const ys = scaleLinear()
      .domain([minY, maxY])
      .nice()
      .range([margin.top + innerH, margin.top]);

    return { boxes: computed, yScale: ys };
  }, [series, innerH, margin.top]);

  const xBand = scaleBand<string>()
    .domain(boxes.map((b) => b.label))
    .range([margin.left, margin.left + innerW])
    .padding(0.35);

  return (
    <div ref={ref}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Box plots comparing ${boxes.map((b) => b.label).join(', ')} with 1.5xIQR fences.`}
        style={{ width: '100%', height: 'auto' }}
      >
        {yScale.ticks(5).map((t) => (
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
              {t}
            </text>
          </g>
        ))}

        {boxes.map((b) => {
          const x = xBand(b.label) ?? margin.left;
          const bw = Math.max(18, xBand.bandwidth());
          const cx = x + bw / 2;
          const isActive = active?.label === b.label;
          const fill = isActive ? '#FF5A1F' : b.color;
          return (
            <g
              key={b.label}
              tabIndex={0}
              role="button"
              aria-label={`${b.label}: Q1 ${b.q1.toFixed(1)}, median ${b.median.toFixed(1)}, Q3 ${b.q3.toFixed(1)}, ${b.outliers.length} outliers`}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setActive(b)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(b)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(isActive ? null : b)}
            >
              {/* Whisker line */}
              <line
                x1={cx}
                x2={cx}
                y1={yScale(b.whiskerLow)}
                y2={yScale(b.whiskerHigh)}
                stroke="#171717"
                strokeWidth={1.4}
              />
              {/* Caps */}
              <line
                x1={cx - bw * 0.25}
                x2={cx + bw * 0.25}
                y1={yScale(b.whiskerLow)}
                y2={yScale(b.whiskerLow)}
                stroke="#171717"
                strokeWidth={1.4}
              />
              <line
                x1={cx - bw * 0.25}
                x2={cx + bw * 0.25}
                y1={yScale(b.whiskerHigh)}
                y2={yScale(b.whiskerHigh)}
                stroke="#171717"
                strokeWidth={1.4}
              />
              {/* IQR Box */}
              <rect
                x={x}
                y={yScale(b.q3)}
                width={bw}
                height={Math.max(2, yScale(b.q1) - yScale(b.q3))}
                fill={fill}
                fillOpacity={0.72}
                stroke="#171717"
                strokeWidth={1.2}
                rx={2}
              />
              {/* Median */}
              <line
                x1={x}
                x2={x + bw}
                y1={yScale(b.median)}
                y2={yScale(b.median)}
                stroke="#171717"
                strokeWidth={2.2}
              />
              {/* Outliers */}
              {b.outliers.map((ov, i) => (
                <circle
                  key={i}
                  cx={cx}
                  cy={yScale(ov)}
                  r={3.5}
                  fill="#FF5A1F"
                  stroke="#171717"
                  strokeWidth={0.9}
                />
              ))}

              <text
                x={cx}
                y={margin.top + innerH + 16}
                textAnchor="middle"
                fontSize={11}
                fill="#171717"
              >
                {b.label}
              </text>
            </g>
          );
        })}

        <text
          transform={`translate(14, ${margin.top + innerH / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill="#171717"
        >
          {yLabel}
        </text>
      </svg>

      {active && (
        <div
          role="status"
          className="font-ui tabular-nums"
          style={{ fontSize: 'var(--text-xs)', fontWeight: 700, marginTop: '4px' }}
        >
          {active.label} — Min {active.min} · Q1 {active.q1.toFixed(1)} · Median{' '}
          {active.median.toFixed(1)} · Q3 {active.q3.toFixed(1)} · Max {active.max} ·{' '}
          {active.outliers.length} IQR outlier(s)
        </div>
      )}
    </div>
  );
};

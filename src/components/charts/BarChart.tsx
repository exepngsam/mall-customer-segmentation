import React, { useState } from 'react';
import { scaleBand, scaleLinear } from 'd3-scale';
import { useContainerWidth } from '../../hooks/useContainerWidth';

export interface GroupedBarSeries {
  key: string;
  label: string;
  color: string;
}

export interface GroupedBarCategory {
  category: string;
  values: Record<string, number>;
}

interface BarChartProps {
  categories: GroupedBarCategory[];
  series: GroupedBarSeries[];
  xLabel: string;
  yLabel?: string;
}

export const BarChart: React.FC<BarChartProps> = ({
  categories,
  series,
  xLabel,
  yLabel = 'Count (customers)',
}) => {
  const { ref, width } = useContainerWidth(420, 240);
  const [hovered, setHovered] = useState<{ cat: string; ser: string; val: number } | null>(null);

  const height = Math.round(Math.min(310, Math.max(220, width * 0.56)));
  const margin = { top: 22, right: 16, bottom: 44, left: 44 };
  const innerW = Math.max(120, width - margin.left - margin.right);
  const innerH = Math.max(110, height - margin.top - margin.bottom);

  const x0 = scaleBand<string>()
    .domain(categories.map((c) => c.category))
    .range([margin.left, margin.left + innerW])
    .paddingInner(0.25)
    .paddingOuter(0.15);

  const x1 = scaleBand<string>()
    .domain(series.map((s) => s.key))
    .range([0, x0.bandwidth()])
    .padding(0.1);

  const maxVal = Math.max(
    1,
    ...categories.flatMap((c) => series.map((s) => c.values[s.key] ?? 0))
  );
  const yScale = scaleLinear()
    .domain([0, maxVal])
    .nice()
    .range([margin.top + innerH, margin.top]);

  return (
    <div ref={ref}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Bar chart of ${xLabel} showing ${series.map((s) => s.label).join(' and ')}.`}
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

        {categories.map((cat) => {
          const cx = x0(cat.category) ?? margin.left;
          return (
            <g key={cat.category} transform={`translate(${cx}, 0)`}>
              {series.map((ser) => {
                const val = cat.values[ser.key] ?? 0;
                const bx = x1(ser.key) ?? 0;
                const bw = Math.max(6, x1.bandwidth());
                const by = yScale(val);
                const bh = margin.top + innerH - by;
                const isActive = hovered?.cat === cat.category && hovered?.ser === ser.label;
                return (
                  <g key={ser.key}>
                    <rect
                      tabIndex={0}
                      role="button"
                      aria-label={`${cat.category}, ${ser.label}: ${val} customers`}
                      x={bx}
                      y={by}
                      width={bw}
                      height={bh}
                      fill={isActive ? '#FF5A1F' : ser.color}
                      rx={2}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHovered({ cat: cat.category, ser: ser.label, val })}
                      onMouseLeave={() => setHovered(null)}
                      onFocus={() => setHovered({ cat: cat.category, ser: ser.label, val })}
                      onBlur={() => setHovered(null)}
                      onClick={() =>
                        setHovered(isActive ? null : { cat: cat.category, ser: ser.label, val })
                      }
                    />
                    <text
                      x={bx + bw / 2}
                      y={Math.max(margin.top + 10, by - 5)}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={700}
                      fill="#171717"
                      className="tabular-nums"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}
              <text
                x={x0.bandwidth() / 2}
                y={margin.top + innerH + 16}
                textAnchor="middle"
                fontSize={11}
                fill="#171717"
              >
                {cat.category}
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
          {xLabel}
        </text>
        <text
          transform={`translate(13, ${margin.top + innerH / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill="#171717"
        >
          {yLabel}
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
      >
        <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
          {series.map((s) => (
            <span key={s.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span
                aria-hidden="true"
                style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: s.color }}
              />
              {s.label}
            </span>
          ))}
        </div>
        {hovered && (
          <span role="status" className="tabular-nums" style={{ fontWeight: 700 }}>
            {hovered.cat} · {hovered.ser}: {hovered.val} customers
          </span>
        )}
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { useContainerWidth } from '../../hooks/useContainerWidth';
import { getClusterColor, getClusterMarkerShape } from '../../ml/clusterPalette';

export interface ScatterPoint {
  id: number | string;
  x: number;
  y: number;
  groupId: number; // 0 = Female or Cluster 0, 1 = Male or Cluster 1, etc.
  groupLabel: string;
  meta: string;
}

export interface ScatterCentroid {
  groupId: number;
  label: string;
  x: number;
  y: number;
}

interface ScatterPlotProps {
  points: ScatterPoint[];
  xLabel: string;
  yLabel: string;
  groupMode?: 'gender' | 'cluster';
  selectedGroupId?: number | null;
  onSelectGroup?: (id: number | null) => void;
  centroids?: ScatterCentroid[];
}

function markerPath(shape: ReturnType<typeof getClusterMarkerShape>, r: number): string {
  switch (shape) {
    case 'square':
      return `M${-r},${-r} H${r} V${r} H${-r} Z`;
    case 'triangle':
      return `M0,${-r * 1.2} L${r * 1.1},${r * 0.95} L${-r * 1.1},${r * 0.95} Z`;
    case 'diamond':
      return `M0,${-r * 1.25} L${r * 1.15},0 L0,${r * 1.25} L${-r * 1.15},0 Z`;
    case 'cross': {
      const arm = r * 0.45;
      const len = r * 1.15;
      return `M${-arm},${-len} H${arm} V${-arm} H${len} V${arm} H${arm} V${len} H${-arm} V${arm} H${-len} V${-arm} H${-arm} Z`;
    }
    case 'circle':
    default:
      return '';
  }
}

export const ScatterPlot: React.FC<ScatterPlotProps> = ({
  points,
  xLabel,
  yLabel,
  groupMode = 'gender',
  selectedGroupId = null,
  onSelectGroup,
  centroids,
}) => {
  const { ref, width } = useContainerWidth(460, 220);
  const [activePt, setActivePt] = useState<ScatterPoint | null>(null);

  const height = Math.round(Math.min(370, Math.max(250, width * 0.65)));
  const margin = { top: 20, right: 18, bottom: 46, left: 50 };
  const innerW = Math.max(140, width - margin.left - margin.right);
  const innerH = Math.max(130, height - margin.top - margin.bottom);

  const { xScale, yScale, legendGroups } = useMemo(() => {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const minX = xs.length ? Math.min(...xs) : 0;
    const maxX = xs.length ? Math.max(...xs) : 100;
    const minY = ys.length ? Math.min(...ys) : 0;
    const maxY = ys.length ? Math.max(...ys) : 100;

    const padX = Math.max(2, (maxX - minX) * 0.08);
    const padY = Math.max(2, (maxY - minY) * 0.08);

    const xSc = scaleLinear()
      .domain([minX - padX, maxX + padX])
      .nice()
      .range([margin.left, margin.left + innerW]);

    const ySc = scaleLinear()
      .domain([minY - padY, maxY + padY])
      .nice()
      .range([margin.top + innerH, margin.top]);

    const groupMap = new Map<number, { groupId: number; label: string; count: number }>();
    for (const p of points) {
      const existing = groupMap.get(p.groupId);
      if (existing) {
        existing.count++;
      } else {
        groupMap.set(p.groupId, { groupId: p.groupId, label: p.groupLabel, count: 1 });
      }
    }

    return {
      xScale: xSc,
      yScale: ySc,
      legendGroups: Array.from(groupMap.values()).sort((a, b) => a.groupId - b.groupId),
    };
  }, [points, innerW, innerH, margin.left, margin.top]);

  const getColor = (groupId: number) => {
    if (groupMode === 'gender') {
      return groupId === 0 ? '#8E4A5C' : '#2B5B6C';
    }
    return getClusterColor(groupId, selectedGroupId);
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Scatter plot of ${xLabel} versus ${yLabel} with ${points.length} points.`}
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

        {xScale.ticks(5).map((t) => (
          <g key={`x-${t}`}>
            <line
              x1={xScale(t)}
              x2={xScale(t)}
              y1={margin.top}
              y2={margin.top + innerH}
              stroke="rgba(23,23,23,0.08)"
            />
            <text
              x={xScale(t)}
              y={margin.top + innerH + 16}
              textAnchor="middle"
              fontSize={11}
              fill="#5F5B55"
              className="tabular-nums"
            >
              {t}
            </text>
          </g>
        ))}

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
          transform={`translate(14, ${margin.top + innerH / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill="#171717"
        >
          {yLabel}
        </text>

        {points.map((pt, idx) => {
          const px = xScale(pt.x);
          const py = yScale(pt.y);
          const color = getColor(pt.groupId);
          const shape = getClusterMarkerShape(pt.groupId);
          const dimmed = selectedGroupId !== null && selectedGroupId !== pt.groupId;
          const isHovered = activePt === pt;

          return (
            <g
              key={`${pt.id}-${idx}`}
              tabIndex={0}
              role="button"
              aria-label={`${pt.groupLabel}, ${xLabel} ${pt.x}, ${yLabel} ${pt.y}. ${pt.meta}`}
              transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)})`}
              style={{ cursor: 'pointer', opacity: dimmed ? 0.28 : 0.88 }}
              onMouseEnter={() => setActivePt(pt)}
              onMouseLeave={() => setActivePt(null)}
              onFocus={() => setActivePt(pt)}
              onBlur={() => setActivePt(null)}
              onClick={() => {
                setActivePt(pt);
                if (onSelectGroup) {
                  onSelectGroup(selectedGroupId === pt.groupId ? null : pt.groupId);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActivePt(pt);
                  if (onSelectGroup) {
                    onSelectGroup(selectedGroupId === pt.groupId ? null : pt.groupId);
                  }
                }
              }}
            >
              {shape === 'circle' ? (
                <circle
                  r={isHovered ? 6 : 4.2}
                  fill={color}
                  stroke={isHovered ? '#171717' : '#FFFFFF'}
                  strokeWidth={isHovered ? 1.5 : 0.8}
                />
              ) : (
                <path
                  d={markerPath(shape, isHovered ? 5.6 : 4.1)}
                  fill={color}
                  stroke={isHovered ? '#171717' : '#FFFFFF'}
                  strokeWidth={isHovered ? 1.5 : 0.8}
                />
              )}
            </g>
          );
        })}

        {centroids?.map((c) => {
          const cx = xScale(c.x);
          const cy = yScale(c.y);
          return (
            <g
              key={`cent-${c.groupId}`}
              transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`}
              style={{ pointerEvents: 'none' }}
            >
              <circle r={9} fill="#FFFFFF" stroke="#171717" strokeWidth={2} />
              <path d="M-4,-4 L4,4 M4,-4 L-4,4" stroke="#171717" strokeWidth={2} />
              <text
                y={-13}
                textAnchor="middle"
                fontSize={11}
                fontWeight={800}
                fill="#171717"
              >
                {c.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-2)',
          marginTop: 'var(--space-2)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          {legendGroups.map((g) => {
            const active = selectedGroupId === g.groupId;
            return (
              <button
                key={g.groupId}
                type="button"
                disabled={!onSelectGroup}
                onClick={() => onSelectGroup?.(active ? null : g.groupId)}
                style={{
                  minHeight: onSelectGroup ? '44px' : '28px',
                  padding: '2px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: active ? '1px solid var(--ink)' : '1px solid var(--border)',
                  backgroundColor: active ? 'var(--bg-panel)' : 'var(--bg-surface)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 'var(--text-xs)',
                  fontFamily: 'var(--font-ui)',
                  fontWeight: 600,
                  cursor: onSelectGroup ? 'pointer' : 'default',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    backgroundColor: getColor(g.groupId),
                  }}
                />
                <span className="tabular-nums">
                  {g.label} ({g.count})
                </span>
              </button>
            );
          })}
        </div>

        {activePt && (
          <div role="status" className="font-ui tabular-nums" style={{ fontSize: 'var(--text-xs)', fontWeight: 700 }}>
            {activePt.groupLabel} · {xLabel}: {activePt.x} · {yLabel}: {activePt.y} ({activePt.meta})
          </div>
        )}
      </div>
    </div>
  );
};

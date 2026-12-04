import React, { useEffect, useMemo, useRef, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { curveLinearClosed, line } from 'd3-shape';
import { ClusteringPipelineResult, PreprocessedData } from '../../ml/types';
import {
  computeConvexHull,
  getClusterColor,
  getClusterMarkerShape,
} from '../../ml/clusterPalette';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface HeroClusterPlotProps {
  preprocessed: PreprocessedData;
  clusteringResult: ClusteringPipelineResult | null;
  isSample: boolean;
  selectedClusterId: number | null;
  onSelectCluster?: (clusterId: number | null) => void;
}

interface HoveredPoint {
  index: number;
  x: number;
  y: number;
  clusterId: number;
  income: number;
  spending: number;
  age: number;
  gender: string;
  customerId: number | null;
}

function renderMarkerPath(shape: ReturnType<typeof getClusterMarkerShape>, r: number): string {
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

export const HeroClusterPlot: React.FC<HeroClusterPlotProps> = ({
  preprocessed,
  clusteringResult,
  isSample,
  selectedClusterId,
  onSelectCluster,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 520, height: 420 });
  const reducedMotion = useReducedMotion();
  const [settled, setSettled] = useState<boolean>(reducedMotion);
  const [hovered, setHovered] = useState<HoveredPoint | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(220, Math.round(entry.contentRect.width));
      const h = Math.round(Math.min(460, Math.max(260, w * 0.78)));
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setSize((prev) =>
          Math.abs(prev.width - w) >= 2 || Math.abs(prev.height - h) >= 2
            ? { width: w, height: h }
            : prev
        );
      });
    });
    ro.observe(el);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setSettled(true);
      return;
    }
    setSettled(false);
    const timer = window.setTimeout(() => {
      setSettled(true);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [reducedMotion, preprocessed.records.length, clusteringResult?.cacheKey]);

  const margin = { top: 28, right: 24, bottom: 48, left: 52 };
  const innerW = Math.max(160, size.width - margin.left - margin.right);
  const innerH = Math.max(160, size.height - margin.top - margin.bottom);

  const chartData = useMemo(() => {
    const records = preprocessed.records;
    const labels = clusteringResult?.ok ? clusteringResult.kmeans.labels : [];
    const k = clusteringResult?.ok ? clusteringResult.kmeans.k : 0;

    if (records.length === 0) {
      return null;
    }

    const incomes = records.map((r) => r['Annual Income (k$)']);
    const spends = records.map((r) => r['Spending Score (1-100)']);
    const minInc = Math.min(...incomes);
    const maxInc = Math.max(...incomes);
    const minSp = Math.min(...spends);
    const maxSp = Math.max(...spends);

    const xScale = scaleLinear()
      .domain([Math.max(0, minInc - 8), maxInc + 8])
      .range([margin.left, margin.left + innerW]);

    const yScale = scaleLinear()
      .domain([Math.max(0, minSp - 8), Math.min(105, maxSp + 8)])
      .range([margin.top + innerH, margin.top]);

    const points = records.map((rec, i) => {
      const fx = xScale(rec['Annual Income (k$)']);
      const fy = yScale(rec['Spending Score (1-100)']);

      // Unsorted initial spread around plot center using deterministic golden angle
      const angle = i * 2.399963229728653;
      const radiusFactor = Math.sqrt((i + 0.5) / records.length);
      const sx = margin.left + innerW * (0.5 + 0.38 * radiusFactor * Math.cos(angle));
      const sy = margin.top + innerH * (0.5 + 0.38 * radiusFactor * Math.sin(angle));

      return {
        index: i,
        customerId: rec.CustomerID,
        gender: rec.Gender,
        age: rec.Age,
        income: rec['Annual Income (k$)'],
        spending: rec['Spending Score (1-100)'],
        clusterId: labels[i] ?? 0,
        finalX: fx,
        finalY: fy,
        startX: sx,
        startY: sy,
      };
    });

    const hullLine = line<[number, number]>()
      .x((d) => d[0])
      .y((d) => d[1])
      .curve(curveLinearClosed);

    const hulls: Array<{
      clusterId: number;
      path: string;
      labelX: number;
      labelY: number;
      count: number;
    }> = [];

    for (let c = 0; c < k; c++) {
      const clusterPts = points
        .filter((p) => p.clusterId === c)
        .map((p): [number, number] => [p.finalX, p.finalY]);
      if (clusterPts.length === 0) continue;

      const hull = computeConvexHull(clusterPts);
      const path = hull.length >= 3 ? hullLine(hull) ?? '' : '';
      const cx = clusterPts.reduce((s, p) => s + p[0], 0) / clusterPts.length;
      const cy = clusterPts.reduce((s, p) => s + p[1], 0) / clusterPts.length;
      hulls.push({
        clusterId: c,
        path,
        labelX: cx,
        labelY: cy,
        count: clusterPts.length,
      });
    }

    return {
      xScale,
      yScale,
      xTicks: xScale.ticks(5),
      yTicks: yScale.ticks(5),
      points,
      hulls,
      k,
    };
  }, [preprocessed.records, clusteringResult, innerW, innerH, margin.left, margin.top]);

  return (
    <figure
      ref={containerRef}
      style={{
        margin: 0,
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-md)',
        padding: 'var(--space-4)',
        position: 'relative',
      }}
      aria-labelledby="hero-fig-title"
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-2)',
          marginBottom: 'var(--space-2)',
        }}
      >
        <figcaption
          id="hero-fig-title"
          className="font-ui"
          style={{ fontSize: 'var(--text-xs)', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}
        >
          Fig 01 · Live K-Means Customer Segmentation
        </figcaption>
        {isSample && (
          <span
            className="font-ui"
            style={{
              fontSize: 'var(--text-xs)',
              fontWeight: 700,
              color: 'var(--warning)',
              backgroundColor: '#FFF6E8',
              border: '1px solid rgba(128, 83, 10, 0.35)',
              padding: '2px 8px',
              borderRadius: 'var(--radius-sm)',
            }}
          >
            Sample data
          </span>
        )}
      </div>

      {chartData ? (
        <svg
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${size.width} ${size.height}`}
          role="img"
          aria-label={`Scatter plot of ${chartData.points.length} customers segmented into ${chartData.k} K-Means clusters across Annual Income and Spending Score.`}
          style={{ overflow: 'visible', width: '100%', height: 'auto' }}
        >
          {/* Axes & Grid */}
          {chartData.yTicks.map((t) => (
            <g key={`y-${t}`}>
              <line
                x1={margin.left}
                x2={margin.left + innerW}
                y1={chartData.yScale(t)}
                y2={chartData.yScale(t)}
                stroke="rgba(23,23,23,0.08)"
              />
              <text
                x={margin.left - 8}
                y={chartData.yScale(t)}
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
          {chartData.xTicks.map((t) => (
            <g key={`x-${t}`}>
              <line
                x1={chartData.xScale(t)}
                x2={chartData.xScale(t)}
                y1={margin.top}
                y2={margin.top + innerH}
                stroke="rgba(23,23,23,0.08)"
              />
              <text
                x={chartData.xScale(t)}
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

          {/* Axis labels */}
          <text
            x={margin.left + innerW / 2}
            y={size.height - 8}
            textAnchor="middle"
            fontSize={11}
            fontWeight={600}
            fill="#171717"
          >
            Annual Income (k$)
          </text>
          <text
            transform={`translate(15, ${margin.top + innerH / 2}) rotate(-90)`}
            textAnchor="middle"
            fontSize={11}
            fontWeight={600}
            fill="#171717"
          >
            Spending Score (1–100)
          </text>

          {/* Geometric cluster hull outlines (fade in once settled) */}
          <g
            style={{
              opacity: settled ? 1 : 0,
              transition: reducedMotion ? 'none' : 'opacity 360ms var(--ease-editorial) 240ms',
            }}
          >
            {chartData.hulls.map((hull) => {
              const color = getClusterColor(hull.clusterId, selectedClusterId);
              const isSelected = selectedClusterId === hull.clusterId;
              return (
                <g key={`hull-${hull.clusterId}`}>
                  {hull.path && (
                    <path
                      d={hull.path}
                      fill={color}
                      fillOpacity={isSelected ? 0.14 : 0.06}
                      stroke={color}
                      strokeWidth={isSelected ? 2 : 1.2}
                      strokeDasharray={isSelected ? undefined : '4 3'}
                    />
                  )}
                  <text
                    x={hull.labelX}
                    y={hull.labelY}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={12}
                    fontWeight={800}
                    fill="#171717"
                    stroke="#FFFFFF"
                    strokeWidth={4}
                    paintOrder="stroke"
                    style={{ pointerEvents: 'none' }}
                  >
                    C{hull.clusterId}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Customer points (start unsorted, settle once into computed cluster locations) */}
          <g>
            {chartData.points.map((pt) => {
              const x = settled ? pt.finalX : pt.startX;
              const y = settled ? pt.finalY : pt.startY;
              const color = getClusterColor(pt.clusterId, selectedClusterId);
              const shape = getClusterMarkerShape(pt.clusterId);
              const isDimmed = selectedClusterId !== null && selectedClusterId !== pt.clusterId;

              return (
                <g
                  key={pt.index}
                  tabIndex={0}
                  role="button"
                  aria-label={`Customer ${pt.customerId ?? pt.index + 1}, Cluster ${pt.clusterId}, Income ${pt.income} k$, Spending Score ${pt.spending}`}
                  transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}
                  style={{
                    cursor: 'pointer',
                    opacity: isDimmed ? 0.35 : 0.9,
                    transformBox: 'fill-box',
                    transition: reducedMotion
                      ? 'none'
                      : `transform 520ms var(--ease-editorial) ${(pt.index % 10) * 10}ms, opacity 160ms ease`,
                  }}
                  onMouseEnter={() =>
                    setHovered({
                      index: pt.index,
                      x: pt.finalX,
                      y: pt.finalY,
                      clusterId: pt.clusterId,
                      income: pt.income,
                      spending: pt.spending,
                      age: pt.age,
                      gender: pt.gender,
                      customerId: pt.customerId,
                    })
                  }
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() =>
                    setHovered({
                      index: pt.index,
                      x: pt.finalX,
                      y: pt.finalY,
                      clusterId: pt.clusterId,
                      income: pt.income,
                      spending: pt.spending,
                      age: pt.age,
                      gender: pt.gender,
                      customerId: pt.customerId,
                    })
                  }
                  onBlur={() => setHovered(null)}
                  onClick={() =>
                    onSelectCluster?.(selectedClusterId === pt.clusterId ? null : pt.clusterId)
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCluster?.(selectedClusterId === pt.clusterId ? null : pt.clusterId);
                    }
                  }}
                >
                  {shape === 'circle' ? (
                    <circle r={4.2} fill={color} stroke="#FFFFFF" strokeWidth={0.9} />
                  ) : (
                    <path
                      d={renderMarkerPath(shape, 4.1)}
                      fill={color}
                      stroke="#FFFFFF"
                      strokeWidth={0.8}
                    />
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      ) : (
        <p style={{ color: 'var(--text-secondary)' }}>No valid rows available to plot.</p>
      )}

      {hovered && (
        <div
          role="status"
          className="font-ui tabular-nums"
          style={{
            position: 'absolute',
            right: 'var(--space-4)',
            bottom: 'var(--space-4)',
            backgroundColor: 'var(--ink)',
            color: 'var(--bg-surface)',
            padding: 'var(--space-2) var(--space-3)',
            borderRadius: 'var(--radius-sm)',
            fontSize: 'var(--text-xs)',
            pointerEvents: 'none',
            boxShadow: '0 4px 16px rgba(23,23,23,0.18)',
          }}
        >
          <strong>
            C{hovered.clusterId} · Customer #{hovered.customerId ?? hovered.index + 1}
          </strong>
          <div>
            {hovered.gender}, {hovered.age} yrs · Income {hovered.income} k$ · Score{' '}
            {hovered.spending}
          </div>
        </div>
      )}

      {/* Cluster legend (colour + number) */}
      {chartData && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 'var(--space-2)',
            marginTop: 'var(--space-3)',
          }}
        >
          {chartData.hulls.map((h) => {
            const active = selectedClusterId === h.clusterId;
            return (
              <button
                key={`leg-${h.clusterId}`}
                type="button"
                onClick={() => onSelectCluster?.(active ? null : h.clusterId)}
                style={{
                  minHeight: '44px',
                  padding: '6px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: active ? '1px solid var(--ink)' : '1px solid var(--border)',
                  backgroundColor: active ? 'var(--bg-panel)' : 'var(--bg-surface)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: 'var(--text-xs)',
                  fontFamily: 'var(--font-ui)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    backgroundColor: getClusterColor(h.clusterId, selectedClusterId),
                  }}
                />
                <span className="tabular-nums">
                  C{h.clusterId} ({h.count})
                </span>
              </button>
            );
          })}
        </div>
      )}

      <p className="sr-only">
        Text alternative: Scatter plot showing {preprocessed.records.length} mall customers grouped
        into {clusteringResult?.kmeans.k ?? 0} K-Means clusters by Annual Income and Spending Score.
      </p>
    </figure>
  );
};

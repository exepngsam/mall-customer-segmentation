import React, { useMemo, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { DendrogramNode } from '../../ml/types';

interface DendrogramChartProps {
  root: DendrogramNode;
  cutHeight: number;
  k: number;
  linkage: string;
  metric: string;
  truncatedFrom?: number;
}

interface PositionedNode {
  node: DendrogramNode;
  x: number;
  y: number;
  left?: PositionedNode;
  right?: PositionedNode;
}

export const DendrogramChart: React.FC<DendrogramChartProps> = ({
  root,
  cutHeight,
  k,
  linkage,
  metric,
  truncatedFrom,
}) => {
  const [hoveredNode, setHoveredNode] = useState<DendrogramNode | null>(null);

  const { leaves, segments, mergeNodes, svgWidth, svgHeight, yScale, margin } = useMemo(() => {
    const leafList: Array<{ node: DendrogramNode; index: number }> = [];
    function collectLeaves(node: DendrogramNode) {
      if (!node.left && !node.right) {
        leafList.push({ node, index: leafList.length });
        return;
      }
      if (node.left) collectLeaves(node.left);
      if (node.right) collectLeaves(node.right);
    }
    collectLeaves(root);

    const m = { top: 22, right: 24, bottom: 54, left: 56 };
    const w = Math.max(580, leafList.length * 24 + m.left + m.right);
    const h = 340;
    const innerH = h - m.top - m.bottom;

    const maxHeight = Math.max(0.001, root.height, cutHeight * 1.1);
    const ySc = scaleLinear()
      .domain([0, maxHeight])
      .nice()
      .range([m.top + innerH, m.top]);

    const xStep = (w - m.left - m.right) / Math.max(1, leafList.length - 1);
    const leafXMap = new Map<number, number>();
    leafList.forEach((item, idx) => {
      leafXMap.set(item.node.id, leafList.length === 1 ? m.left + (w - m.left - m.right) / 2 : m.left + idx * xStep);
    });

    const segs: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    const merges: PositionedNode[] = [];

    function layout(node: DendrogramNode): PositionedNode {
      if (!node.left || !node.right) {
        return {
          node,
          x: leafXMap.get(node.id) ?? m.left,
          y: ySc(0),
        };
      }
      const l = layout(node.left);
      const r = layout(node.right);
      const x = (l.x + r.x) / 2;
      const y = ySc(node.height);

      // U-shaped dendrogram bracket
      segs.push({ x1: l.x, y1: l.y, x2: l.x, y2: y });
      segs.push({ x1: r.x, y1: r.y, x2: r.x, y2: y });
      segs.push({ x1: l.x, y1: y, x2: r.x, y2: y });

      const positioned: PositionedNode = { node, x, y, left: l, right: r };
      merges.push(positioned);
      return positioned;
    }

    layout(root);

    return {
      leaves: leafList.map((item) => ({
        node: item.node,
        x: leafXMap.get(item.node.id) ?? m.left,
      })),
      segments: segs,
      mergeNodes: merges,
      svgWidth: w,
      svgHeight: h,
      yScale: ySc,
      margin: m,
    };
  }, [root, cutHeight]);

  return (
    <div>
      {truncatedFrom && (
        <p style={{ margin: '0 0 var(--space-2)', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
          Display truncated to top {leaves.length} branches out of {truncatedFrom} observations so labels remain legible. Labels in parentheses show merged leaf counts.
        </p>
      )}

      <div className="scroll-container" style={{ padding: 'var(--space-2)' }}>
        <svg
          width={svgWidth}
          height={svgHeight}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          role="img"
          aria-label={`Hierarchical clustering dendrogram (${linkage} linkage, ${metric} distance) with horizontal cut line for k=${k} clusters at height ${cutHeight.toFixed(2)}.`}
        >
          {yScale.ticks(5).map((t) => (
            <g key={`y-${t}`}>
              <line
                x1={margin.left}
                x2={svgWidth - margin.right}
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
                {t.toFixed(1)}
              </text>
            </g>
          ))}

          {/* Dendrogram lines */}
          {segments.map((s, idx) => (
            <line
              key={idx}
              x1={s.x1}
              y1={s.y1}
              x2={s.x2}
              y2={s.y2}
              stroke="#171717"
              strokeWidth={1.3}
            />
          ))}

          {/* Cut line */}
          <line
            x1={margin.left}
            x2={svgWidth - margin.right}
            y1={yScale(cutHeight)}
            y2={yScale(cutHeight)}
            stroke="#FF5A1F"
            strokeWidth={2}
            strokeDasharray="6 4"
          />
          <text
            x={svgWidth - margin.right}
            y={Math.max(14, yScale(cutHeight) - 6)}
            textAnchor="end"
            fontSize={11}
            fontWeight={700}
            fill="#A8360C"
            className="tabular-nums"
          >
            Cut (k={k}, h={cutHeight.toFixed(2)})
          </text>

          {/* Interactive merge nodes */}
          {mergeNodes.map((m) => (
            <circle
              key={m.node.id}
              tabIndex={0}
              role="button"
              aria-label={`Merge height ${m.node.height.toFixed(2)}, ${m.node.size} observations`}
              cx={m.x}
              cy={m.y}
              r={hoveredNode?.id === m.node.id ? 5 : 3}
              fill={hoveredNode?.id === m.node.id ? '#FF5A1F' : '#2B5B6C'}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoveredNode(m.node)}
              onMouseLeave={() => setHoveredNode(null)}
              onFocus={() => setHoveredNode(m.node)}
              onBlur={() => setHoveredNode(null)}
            />
          ))}

          {/* Leaf labels */}
          {leaves.map((leaf) => (
            <text
              key={leaf.node.id}
              transform={`translate(${leaf.x}, ${yScale(0) + 12}) rotate(-55)`}
              textAnchor="end"
              fontSize={10}
              fill="#5F5B55"
              className="tabular-nums"
            >
              {leaf.node.label ?? leaf.node.id}
            </text>
          ))}

          <text
            transform={`translate(14, ${(margin.top + yScale(0)) / 2}) rotate(-90)`}
            textAnchor="middle"
            fontSize={11}
            fontWeight={600}
            fill="#171717"
          >
            Merge Distance ({linkage})
          </text>
        </svg>
      </div>

      {hoveredNode && (
        <div role="status" className="font-ui tabular-nums" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, marginTop: 6 }}>
          Merge height: {hoveredNode.height.toFixed(3)} · Subtree observations: {hoveredNode.size}
        </div>
      )}
    </div>
  );
};

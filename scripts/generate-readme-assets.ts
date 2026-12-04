import fs from 'node:fs';
import path from 'node:path';
import { generateSampleCsvString } from '../src/ml/sampleData';
import { parseCsvText } from '../src/ml/csvLoader';
import { assessDataQuality } from '../src/ml/quality';
import { computeCorrelationMatrix, computeDescriptiveStats } from '../src/ml/stats';
import { preprocessDataset } from '../src/ml/preprocessing';
import { runClusteringPipeline } from '../src/ml/pipeline';
import { runKMeansWithTrace } from '../src/ml/kmeans';
import { buildSegmentProfiles } from '../src/ml/interpretation';
import { CLUSTER_PALETTE, computeConvexHull } from '../src/ml/clusterPalette';
import { DEFAULT_PREPROCESSING_CONFIG } from '../src/ml/types';

const OUT_DIR = path.resolve('docs/readme');
fs.mkdirSync(OUT_DIR, { recursive: true });

// 1. Run exact ML pipeline on the active default dataset (seeded synthetic sample, seed=2025)
const csv = generateSampleCsvString(2025);
const parsed = parseCsvText(csv, {
  fileName: 'Sample_Mall_Customers.csv',
  isSample: true,
});
if (!parsed.ok || !parsed.rows) {
  throw new Error(parsed.error || 'Failed to parse sample CSV');
}

const quality = assessDataQuality(parsed.rows);
const prep = preprocessDataset(parsed.rows, DEFAULT_PREPROCESSING_CONFIG);
if (!prep.ok) {
  throw new Error(prep.error || 'Preprocessing failed');
}

const descStats = computeDescriptiveStats(prep.records);
const corr = computeCorrelationMatrix(prep.records);
const pipeline = runClusteringPipeline({
  cacheKey: 'readme-default',
  preprocessed: prep,
  requestedK: null,
  linkage: 'ward',
  metric: 'euclidean',
});
if (!pipeline.ok) {
  throw new Error(pipeline.error || 'Clustering pipeline failed');
}

const k = pipeline.kmeans.k;
const traced = runKMeansWithTrace(prep.matrix, prep.records, k);
const profiles = buildSegmentProfiles(
  prep.records,
  pipeline.kmeans.labels,
  k,
  `K-Means (k=${k}, StandardScaler)`
);

// Also compute k=5 comparison if suggestedK !== 5 so README can honestly report both optimal suggested k and 5-segment view if desired
const pipelineK5 =
  k === 5
    ? pipeline
    : runClusteringPipeline({
        cacheKey: 'readme-k5',
        preprocessed: prep,
        requestedK: 5,
        linkage: 'ward',
        metric: 'euclidean',
      });

const summary = {
  dataset: {
    isSample: true,
    seed: 2025,
    rows: parsed.rows.length,
    validRows: quality.validForClusteringCount,
    femaleCount: prep.records.filter((r) => r.Gender === 'Female').length,
    maleCount: prep.records.filter((r) => r.Gender === 'Male').length,
  },
  descriptiveStats: descStats,
  correlations: corr.pairs,
  suggestedK: pipeline.suggestedK,
  sweep: pipeline.sweep,
  optimalRun: {
    k,
    kmeansMetrics: pipeline.kmeansMetrics,
    hierarchicalMetrics: pipeline.hierarchicalMetrics,
    adjustedRandIndex: pipeline.adjustedRandIndex,
    kmeansWcss: pipeline.kmeans.wcss,
    kmeansIterations: pipeline.kmeans.iterations,
    profiles,
  },
  k5Run: pipelineK5.ok
    ? {
        k: 5,
        kmeansMetrics: pipelineK5.kmeansMetrics,
        hierarchicalMetrics: pipelineK5.hierarchicalMetrics,
        adjustedRandIndex: pipelineK5.adjustedRandIndex,
        profiles: buildSegmentProfiles(
          prep.records,
          pipelineK5.kmeans.labels,
          5,
          'K-Means (k=5, StandardScaler)'
        ),
      }
    : null,
  traceSteps: traced.trace.map((t) => ({
    iteration: t.iteration,
    wcss: Number(t.wcss.toFixed(4)),
    centroidsOriginal: t.centroidsScaled.map((c) => ({
      income: Number((c[0] * prep.scales[0] + prep.means[0]).toFixed(2)),
      spending: Number((c[1] * prep.scales[1] + prep.means[1]).toFixed(2)),
    })),
  })),
};

fs.writeFileSync(path.join(OUT_DIR, 'computed-results.json'), JSON.stringify(summary, null, 2));

// Helper: map Income [10..145] and Spending [0..105] to SVG coordinates
function makeMapper(x0: number, y0: number, w: number, h: number) {
  const minInc = 10;
  const maxInc = 145;
  const minSp = 0;
  const maxSp = 104;
  return {
    mapX: (inc: number) => x0 + ((inc - minInc) / (maxInc - minInc)) * w,
    mapY: (sp: number) => y0 + h - ((sp - minSp) / (maxSp - minSp)) * h,
  };
}

// -----------------------------------------------------------------------------
// 1. HERO BANNER SVG (1280 x 480) — entrance plays once and holds
// -----------------------------------------------------------------------------
function buildHeroBannerSvg(): string {
  const W = 1280;
  const H = 480;
  const px = 660;
  const py = 54;
  const pw = 564;
  const ph = 372;
  const { mapX, mapY } = makeMapper(px + 42, py + 34, pw - 74, ph - 82);

  // Build points from real active dataset + real K-Means assignments
  const pts = prep.records.map((rec, i) => {
    const fx = mapX(rec['Annual Income (k$)']);
    const fy = mapY(rec['Spending Score (1-100)']);
    // Deterministic scattered initial positions inside plot frame
    const angle = i * 2.399963229728653;
    const r = Math.sqrt((i + 0.5) / prep.records.length);
    const sx = px + 42 + (pw - 74) * (0.5 + 0.42 * r * Math.cos(angle));
    const sy = py + 34 + (ph - 82) * (0.5 + 0.42 * r * Math.sin(angle));
    const dx = sx - fx;
    const dy = sy - fy;
    const clusterId = pipeline.kmeans.labels[i];
    return { i, fx, fy, dx, dy, clusterId };
  });

  // Compute real cluster convex hulls
  const hulls: Array<{ clusterId: number; pathD: string; cx: number; cy: number; count: number }> = [];
  for (let c = 0; c < k; c++) {
    const clusterPts = pts.filter((p) => p.clusterId === c).map((p): [number, number] => [p.fx, p.fy]);
    if (clusterPts.length < 3) continue;
    const hull = computeConvexHull(clusterPts);
    const pathD = hull.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ' Z';
    const cx = clusterPts.reduce((s, p) => s + p[0], 0) / clusterPts.length;
    const cy = clusterPts.reduce((s, p) => s + p[1], 0) / clusterPts.length;
    hulls.push({ clusterId: c, pathD, cx, cy, count: clusterPts.length });
  }

  // Group point animation classes into 6 staggered buckets to keep CSS compact & crisp
  const pointElements = pts
    .map((p) => {
      const color = CLUSTER_PALETTE[p.clusterId % CLUSTER_PALETTE.length];
      const delay = (0.35 + (p.i % 12) * 0.045).toFixed(2);
      return `<g class="pt" style="--dx:${p.dx.toFixed(1)}px;--dy:${p.dy.toFixed(1)}px;animation-delay:${delay}s"><circle cx="${p.fx.toFixed(1)}" cy="${p.fy.toFixed(1)}" r="4.1" fill="${color}" stroke="#FFFFFF" stroke-width="0.9"/></g>`;
    })
    .join('\n      ');

  const hullElements = hulls
    .map((h) => {
      const color = CLUSTER_PALETTE[h.clusterId % CLUSTER_PALETTE.length];
      return `<path d="${h.pathD}" fill="${color}" fill-opacity="0.08" stroke="${color}" stroke-width="1.3" stroke-dasharray="4 3"/>
      <text x="${h.cx.toFixed(1)}" y="${h.cy.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="12" font-weight="800" fill="#171717" stroke="#FFFFFF" stroke-width="3.5" paint-order="stroke">C${h.clusterId}</text>`;
    })
    .join('\n      ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Mall Customer Segmentation hero banner showing 200 customers settling from a scattered cloud into ${k} K-Means clusters.">
  <style>
    .bg-font { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .line-reveal {
      opacity: 0.15;
      transform: translateY(16px);
      animation: lineIn 0.75s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .l1 { animation-delay: 0.05s; }
    .l2 { animation-delay: 0.18s; }
    .l3 { animation-delay: 0.32s; }
    .sub { opacity: 0.25; animation: fadeIn 0.7s ease-out 0.55s forwards; }
    .pt {
      opacity: 0.85;
      transform: translate(var(--dx), var(--dy));
      animation: settlePoint 1.35s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .hulls {
      opacity: 0;
      animation: fadeIn 0.65s ease-out 1.45s forwards;
    }
    @keyframes lineIn {
      from { opacity: 0.15; transform: translateY(16px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes fadeIn {
      to { opacity: 1; }
    }
    @keyframes settlePoint {
      0%   { transform: translate(var(--dx), var(--dy)); opacity: 0.85; }
      100% { transform: translate(0px, 0px); opacity: 0.94; }
    }
    @media (prefers-reduced-motion: reduce) {
      .line-reveal, .sub, .pt, .hulls {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  </style>

  <!-- Editorial Warm Bone Canvas -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="#E9E6E1" stroke="rgba(23,23,23,0.14)"/>

  <!-- Left Editorial Column -->
  <g class="bg-font">
    <text x="56" y="76" font-size="12" font-weight="700" letter-spacing="2.2" fill="#5F5B55">UNSUPERVISED MACHINE LEARNING · CLIENT-SIDE STUDIO</text>
    <rect x="56" y="92" width="48" height="3" fill="#FF5A1F"/>

    <text x="56" y="168" font-size="62" font-weight="900" letter-spacing="-1.8" fill="#171717" class="line-reveal l1">MALL</text>
    <text x="56" y="234" font-size="62" font-weight="900" letter-spacing="-1.8" fill="#171717" class="line-reveal l2">CUSTOMER</text>
    <text x="56" y="300" font-size="62" font-weight="900" letter-spacing="-1.8" fill="#A8360C" class="line-reveal l3">SEGMENTATION.</text>

    <text x="56" y="348" font-size="16" font-weight="400" fill="#5F5B55" class="sub">From raw CSV audit to K-Means, Hierarchical clustering,</text>
    <text x="56" y="372" font-size="16" font-weight="400" fill="#5F5B55" class="sub">internal validity evaluation, and testable segment hypotheses.</text>

    <!-- Bottom live summary pills -->
    <g class="sub">
      <rect x="56" y="402" width="128" height="30" rx="5" fill="#F4F2EE" stroke="rgba(23,23,23,0.14)"/>
      <text x="120" y="421" text-anchor="middle" font-size="12" font-weight="700" fill="#171717">200 RECORDS</text>

      <rect x="196" y="402" width="160" height="30" rx="5" fill="#F4F2EE" stroke="rgba(23,23,23,0.14)"/>
      <text x="276" y="421" text-anchor="middle" font-size="12" font-weight="700" fill="#171717">K = ${k} · SIL ${pipeline.kmeansMetrics.silhouette.toFixed(3)}</text>

      <rect x="368" y="402" width="194" height="30" rx="5" fill="#FFF6E8" stroke="rgba(128,83,10,0.35)"/>
      <text x="465" y="421" text-anchor="middle" font-size="11.5" font-weight="700" fill="#80530A">SAMPLE DATA · SEED 2025</text>
    </g>
  </g>

  <!-- Right Live Clustering Panel -->
  <g class="bg-font">
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="10" fill="#FFFFFF" stroke="rgba(23,23,23,0.14)"/>
    <text x="${px + 20}" y="${py + 24}" font-size="11" font-weight="700" letter-spacing="1.2" fill="#A8360C">FIG 01 · K-MEANS CLUSTERS (INCOME VS SPENDING SCORE)</text>

    <!-- Grid lines -->
    <line x1="${px + 42}" y1="${mapY(25).toFixed(1)}" x2="${px + pw - 32}" y2="${mapY(25).toFixed(1)}" stroke="rgba(23,23,23,0.06)"/>
    <line x1="${px + 42}" y1="${mapY(50).toFixed(1)}" x2="${px + pw - 32}" y2="${mapY(50).toFixed(1)}" stroke="rgba(23,23,23,0.06)"/>
    <line x1="${px + 42}" y1="${mapY(75).toFixed(1)}" x2="${px + pw - 32}" y2="${mapY(75).toFixed(1)}" stroke="rgba(23,23,23,0.06)"/>
    <line x1="${mapX(40).toFixed(1)}" y1="${py + 34}" x2="${mapX(40).toFixed(1)}" y2="${py + ph - 48}" stroke="rgba(23,23,23,0.06)"/>
    <line x1="${mapX(80).toFixed(1)}" y1="${py + 34}" x2="${mapX(80).toFixed(1)}" y2="${py + ph - 48}" stroke="rgba(23,23,23,0.06)"/>
    <line x1="${mapX(120).toFixed(1)}" y1="${py + 34}" x2="${mapX(120).toFixed(1)}" y2="${py + ph - 48}" stroke="rgba(23,23,23,0.06)"/>

    <!-- Axis labels -->
    <text x="${px + pw / 2 + 6}" y="${py + ph - 16}" text-anchor="middle" font-size="11" font-weight="600" fill="#5F5B55">Annual Income (k$)</text>
    <text transform="translate(${px + 18}, ${py + ph / 2 - 8}) rotate(-90)" text-anchor="middle" font-size="11" font-weight="600" fill="#5F5B55">Spending Score (1–100)</text>

    <!-- Geometric cluster hulls -->
    <g class="hulls">
      ${hullElements}
    </g>

    <!-- 200 real sample points drifting into clusters -->
    <g>
      ${pointElements}
    </g>
  </g>
</svg>
`;
}

// -----------------------------------------------------------------------------
// 2. WORKFLOW SVG (1280 x 230) — 8 stages lighting up sequentially once
// -----------------------------------------------------------------------------
function buildWorkflowSvg(): string {
  const W = 1280;
  const H = 230;
  const stages = [
    { num: '01', label: 'Data', sub: 'CSV &amp; Mapping' },
    { num: '02', label: 'Quality', sub: 'Missing &amp; 1.5×IQR' },
    { num: '03', label: 'Preprocessing', sub: 'Clean &amp; Encode' },
    { num: '04', label: 'Scaling', sub: 'Z-Score / MinMax' },
    { num: '05', label: 'Clustering', sub: 'K-Means &amp; Ward' },
    { num: '06', label: 'Evaluation', sub: 'Sil · DB · CH · ARI' },
    { num: '07', label: 'Segments', sub: '±0.5 SD Profiles' },
    { num: '08', label: 'Actions', sub: 'Hypotheses &amp; KPIs' },
  ];

  const cardW = 132;
  const gap = 18;
  const startX = 48;
  const y = 78;
  const cardH = 104;

  const nodes = stages
    .map((st, idx) => {
      const x = startX + idx * (cardW + gap);
      const delay = (0.15 + idx * 0.22).toFixed(2);
      const arrow =
        idx < stages.length - 1
          ? `<line x1="${x + cardW + 2}" y1="${y + cardH / 2}" x2="${x + cardW + gap - 2}" y2="${y + cardH / 2}" stroke="#FF5A1F" stroke-width="2" stroke-dasharray="18" class="conn" style="animation-delay:${(0.25 + idx * 0.22).toFixed(2)}s"/>`
          : '';
      return `<g class="stage" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="8" fill="#FFFFFF" stroke="rgba(23,23,23,0.16)" stroke-width="1.2"/>
        <rect x="${x}" y="${y}" width="${cardW}" height="5" rx="2" fill="#FF5A1F" class="bar" style="animation-delay:${delay}s"/>
        <text x="${x + 14}" y="${y + 28}" font-size="11" font-weight="700" fill="#A8360C">${st.num}</text>
        <text x="${x + 14}" y="${y + 54}" font-size="15" font-weight="800" fill="#171717">${st.label}</text>
        <text x="${x + 14}" y="${y + 78}" font-size="11" font-weight="500" fill="#5F5B55">${st.sub}</text>
      </g>
      ${arrow}`;
    })
    .join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Eight-stage analytical pipeline from Data through Quality, Preprocessing, Scaling, Clustering, Evaluation, Segments, and Marketing Actions.">
  <style>
    .wf-font { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .stage {
      opacity: 0.48;
      transform: translateY(6px);
      animation: stageLit 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .bar {
      opacity: 0.2;
      animation: barLit 0.45s ease-out forwards;
    }
    .conn {
      stroke-dashoffset: 18;
      animation: drawConn 0.3s ease-out forwards;
    }
    @keyframes stageLit {
      from { opacity: 0.48; transform: translateY(6px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes barLit {
      from { opacity: 0.2; }
      to   { opacity: 1; }
    }
    @keyframes drawConn {
      to { stroke-dashoffset: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .stage, .bar, .conn {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
  </style>

  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="#E9E6E1" stroke="rgba(23,23,23,0.14)"/>
  <g class="wf-font">
    <text x="48" y="38" font-size="11" font-weight="700" letter-spacing="1.8" fill="#5F5B55">END-TO-END CLIENT-SIDE PIPELINE</text>
    <text x="48" y="58" font-size="18" font-weight="800" fill="#171717">Eight Reproducible Analytical Stages</text>
    ${nodes}
  </g>
</svg>
`;
}

// -----------------------------------------------------------------------------
// 3. K-MEANS EXPLAINER SVG (1280 x 430) — loops real iteration centroids & labels
// -----------------------------------------------------------------------------
function buildKMeansExplainerSvg(): string {
  const W = 1280;
  const H = 430;
  const px = 460;
  const py = 32;
  const pw = 780;
  const ph = 366;
  const { mapX, mapY } = makeMapper(px + 54, py + 32, pw - 90, ph - 78);

  // Pick up to 4 representative steps from real trace: Init (0), Early (1), Mid, Converged (last)
  const rawTrace = traced.trace;
  const indices =
    rawTrace.length <= 4
      ? rawTrace.map((_, i) => i)
      : [0, 1, Math.floor((rawTrace.length - 1) / 2), rawTrace.length - 1];
  const steps = indices.map((idx) => rawTrace[idx]);

  // Convert scaled centroids back to original Income & Spending units -> SVG coords
  const stepData = steps.map((s) => ({
    iteration: s.iteration,
    wcss: s.wcss,
    labels: s.labels,
    centroids: s.centroidsScaled.map((c) => ({
      x: mapX(c[0] * prep.scales[0] + prep.means[0]),
      y: mapY(c[1] * prep.scales[1] + prep.means[1]),
    })),
  }));

  // Build SMIL / CSS keyframe values across 10s cycle (steps + 3s hold at convergence)
  const totalDur = '10s';
  const keyTimes = '0; 0.22; 0.46; 0.70; 1';

  // Centroid animations using SMIL <animate> on cx/cy for smooth trajectory + hold
  const centroidEls = Array.from({ length: k }, (_, c) => {
    const color = CLUSTER_PALETTE[c % CLUSTER_PALETTE.length];
    const coords = [...stepData, stepData[stepData.length - 1]].map((st) => st.centroids[c]);
    const cxVals = coords.map((pt) => pt.x.toFixed(1)).join('; ');
    const cyVals = coords.map((pt) => pt.y.toFixed(1)).join('; ');
    const trail = stepData
      .map((st, idx) => `${idx === 0 ? 'M' : 'L'}${st.centroids[c].x.toFixed(1)},${st.centroids[c].y.toFixed(1)}`)
      .join(' ');

    return `
      <path d="${trail}" fill="none" stroke="${color}" stroke-width="1.6" stroke-dasharray="3 3" opacity="0.55"/>
      <g>
        <circle cx="${coords[0].x.toFixed(1)}" cy="${coords[0].y.toFixed(1)}" r="10" fill="#FFFFFF" stroke="#171717" stroke-width="2.2">
          <animate attributeName="cx" values="${cxVals}" keyTimes="${keyTimes}" dur="${totalDur}" repeatCount="indefinite"/>
          <animate attributeName="cy" values="${cyVals}" keyTimes="${keyTimes}" dur="${totalDur}" repeatCount="indefinite"/>
        </circle>
        <circle cx="${coords[0].x.toFixed(1)}" cy="${coords[0].y.toFixed(1)}" r="4.5" fill="${color}">
          <animate attributeName="cx" values="${cxVals}" keyTimes="${keyTimes}" dur="${totalDur}" repeatCount="indefinite"/>
          <animate attributeName="cy" values="${cyVals}" keyTimes="${keyTimes}" dur="${totalDur}" repeatCount="indefinite"/>
        </circle>
      </g>`;
  }).join('\n');

  // Points changing colour dynamically as assignments shift across the real iterations
  const pointEls = prep.records
    .map((rec, i) => {
      const x = mapX(rec['Annual Income (k$)']).toFixed(1);
      const y = mapY(rec['Spending Score (1-100)']).toFixed(1);
      const colors = [...stepData, stepData[stepData.length - 1]].map(
        (st) => CLUSTER_PALETTE[st.labels[i] % CLUSTER_PALETTE.length]
      );
      const firstColor = colors[0];
      const changed = new Set(colors).size > 1;
      if (!changed) {
        return `<circle cx="${x}" cy="${y}" r="3.8" fill="${firstColor}" stroke="#FFFFFF" stroke-width="0.7" opacity="0.9"/>`;
      }
      return `<circle cx="${x}" cy="${y}" r="4.2" fill="${firstColor}" stroke="#171717" stroke-width="0.8" opacity="0.95">
        <animate attributeName="fill" values="${colors.join('; ')}" keyTimes="${keyTimes}" calcMode="discrete" dur="${totalDur}" repeatCount="indefinite"/>
      </circle>`;
    })
    .join('\n      ');

  // Iteration pills on left side showing WCSS progression
  const iterRows = stepData
    .map((st, idx) => {
      const rowY = 170 + idx * 52;
      const isLast = idx === stepData.length - 1;
      const title = idx === 0 ? 'Init (k-means++)' : isLast ? `Converged (Iter ${st.iteration})` : `Iteration ${st.iteration}`;
      const activeWindows = [
        '1; 0.35; 0.35; 0.35; 1',
        '0.35; 1; 0.35; 0.35; 0.35',
        '0.35; 0.35; 1; 0.35; 0.35',
        '0.35; 0.35; 0.35; 1; 1',
      ];
      const opVals = activeWindows[idx] ?? '1;1;1;1;1';

      return `<g opacity="${idx === stepData.length - 1 ? 1 : 0.45}">
        <animate attributeName="opacity" values="${opVals}" keyTimes="${keyTimes}" calcMode="discrete" dur="${totalDur}" repeatCount="indefinite"/>
        <rect x="44" y="${rowY}" width="372" height="42" rx="6" fill="#FFFFFF" stroke="${isLast ? '#FF5A1F' : 'rgba(23,23,23,0.16)'}" stroke-width="${isLast ? 1.8 : 1}"/>
        <text x="58" y="${rowY + 25}" font-size="13" font-weight="700" fill="#171717">${title}</text>
        <text x="400" y="${rowY + 25}" text-anchor="end" font-size="12" font-weight="700" fill="#A8360C">WCSS ${st.wcss.toFixed(2)}</text>
      </g>`;
    })
    .join('\n    ');

  const staticCentroidEls = Array.from({ length: k }, (_, c) => {
    const color = CLUSTER_PALETTE[c % CLUSTER_PALETTE.length];
    const last = stepData[stepData.length - 1].centroids[c];
    return `<g>
        <circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="10" fill="#FFFFFF" stroke="#171717" stroke-width="2.2"/>
        <circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="4.5" fill="${color}"/>
      </g>`;
  }).join('\n      ');

  const staticPointEls = prep.records
    .map((rec, i) => {
      const x = mapX(rec['Annual Income (k$)']).toFixed(1);
      const y = mapY(rec['Spending Score (1-100)']).toFixed(1);
      const finalColor = CLUSTER_PALETTE[stepData[stepData.length - 1].labels[i] % CLUSTER_PALETTE.length];
      return `<circle cx="${x}" cy="${y}" r="4.0" fill="${finalColor}" stroke="#FFFFFF" stroke-width="0.8" opacity="0.92"/>`;
    })
    .join('\n      ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Animated K-Means explainer showing customer assignments and centroids converging across ${traced.result.iterations} real iterations for k=${k}.">
  <style>
    .km-font { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .static-layer { display: none; }
    @media (prefers-reduced-motion: reduce) {
      .anim-layer { display: none !important; }
      .static-layer { display: inline !important; }
    }
  </style>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="#F4F2EE" stroke="rgba(23,23,23,0.14)"/>

  <g class="km-font">
    <text x="44" y="48" font-size="11" font-weight="700" letter-spacing="1.8" fill="#A8360C">K-MEANS CONVERGENCE TRACE (k = ${k})</text>
    <text x="44" y="76" font-size="24" font-weight="800" fill="#171717">Assign &amp; Update Centroids</text>
    <text x="44" y="104" font-size="13.5" fill="#5F5B55">1. Initialize k centroids via k-means++ (seed 42).</text>
    <text x="44" y="124" font-size="13.5" fill="#5F5B55">2. Assign each point to nearest centroid, recompute means.</text>
    <text x="44" y="144" font-size="13.5" fill="#5F5B55">3. Repeat until shift ≤ 1e-4 (${traced.result.iterations} total iterations).</text>

    <g class="anim-layer">
      ${iterRows}
    </g>
    <g class="static-layer">
      <rect x="44" y="170" width="372" height="48" rx="6" fill="#FFFFFF" stroke="#FF5A1F" stroke-width="1.8"/>
      <text x="58" y="199" font-size="13" font-weight="700" fill="#171717">Converged (Iter ${traced.result.iterations})</text>
      <text x="400" y="199" text-anchor="end" font-size="12" font-weight="700" fill="#A8360C">WCSS ${traced.result.wcss.toFixed(2)}</text>
    </g>

    <text x="44" y="396" font-size="11" font-weight="600" fill="#5F5B55">Loops every 10s with pause at convergence · Sample data (seed 2025)</text>
  </g>

  <g class="km-font">
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="10" fill="#FFFFFF" stroke="rgba(23,23,23,0.14)"/>
    <text x="${px + 20}" y="${py + 24}" font-size="11" font-weight="700" letter-spacing="1.2" fill="#5F5B55">FIG 02 · CENTROID TRAJECTORIES &amp; RE-ASSIGNMENTS (INCOME VS SPENDING SCORE)</text>

    <line x1="${px + 54}" y1="${mapY(25).toFixed(1)}" x2="${px + pw - 36}" y2="${mapY(25).toFixed(1)}" stroke="rgba(23,23,23,0.06)"/>
    <line x1="${px + 54}" y1="${mapY(50).toFixed(1)}" x2="${px + pw - 36}" y2="${mapY(50).toFixed(1)}" stroke="rgba(23,23,23,0.06)"/>
    <line x1="${px + 54}" y1="${mapY(75).toFixed(1)}" x2="${px + pw - 36}" y2="${mapY(75).toFixed(1)}" stroke="rgba(23,23,23,0.06)"/>

    <text x="${px + pw / 2 + 8}" y="${py + ph - 14}" text-anchor="middle" font-size="11" font-weight="600" fill="#5F5B55">Annual Income (k$)</text>
    <text transform="translate(${px + 20}, ${py + ph / 2}) rotate(-90)" text-anchor="middle" font-size="11" font-weight="600" fill="#5F5B55">Spending Score (1–100)</text>

    <g class="anim-layer">
      ${pointEls}
      ${centroidEls}
    </g>
    <g class="static-layer">
      ${staticPointEls}
      ${staticCentroidEls}
    </g>
  </g>
</svg>
`;
}

// -----------------------------------------------------------------------------
// 4. SECTION DIVIDER SVGs (light & dark themes for <picture>)
// -----------------------------------------------------------------------------
function buildDividerSvg(theme: 'light' | 'dark'): string {
  const baseStroke = theme === 'light' ? 'rgba(23,23,23,0.14)' : 'rgba(233,230,225,0.20)';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 20" width="1280" height="20" role="presentation" aria-hidden="true">
  <style>
    .accent-line {
      stroke-dasharray: 180;
      stroke-dashoffset: 180;
      animation: drawAccent 1.1s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    @keyframes drawAccent {
      to { stroke-dashoffset: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .accent-line { animation: none !important; stroke-dashoffset: 0 !important; }
    }
  </style>
  <line x1="0" y1="10" x2="1280" y2="10" stroke="${baseStroke}" stroke-width="1"/>
  <line x1="0" y1="10" x2="180" y2="10" stroke="#FF5A1F" stroke-width="2.5" class="accent-line"/>
</svg>
`;
}

fs.writeFileSync(path.join(OUT_DIR, 'hero-banner.svg'), buildHeroBannerSvg());
fs.writeFileSync(path.join(OUT_DIR, 'workflow.svg'), buildWorkflowSvg());
fs.writeFileSync(path.join(OUT_DIR, 'kmeans-explainer.svg'), buildKMeansExplainerSvg());
fs.writeFileSync(path.join(OUT_DIR, 'divider-light.svg'), buildDividerSvg('light'));
fs.writeFileSync(path.join(OUT_DIR, 'divider-dark.svg'), buildDividerSvg('dark'));

console.log('Generated SVG assets and computed-results.json in docs/readme/');
console.log('Suggested k:', pipeline.suggestedK, 'Silhouette:', pipeline.kmeansMetrics.silhouette.toFixed(4));

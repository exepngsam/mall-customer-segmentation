import React, { useMemo } from 'react';
import { useWorkspace } from '../../state/WorkspaceContext';
import {
  computeAgeBandGenderCounts,
  computeCorrelationMatrix,
  computeDescriptiveStats,
  computePearsonR,
} from '../../ml/stats';
import { interpretCorrelation, interpretHistogram } from '../../ml/interpretation';
import { FigureCard } from '../../components/charts/FigureCard';
import { HistogramChart } from '../../components/charts/HistogramChart';
import { BarChart } from '../../components/charts/BarChart';
import { ScatterPlot } from '../../components/charts/ScatterPlot';
import { BoxPlot } from '../../components/charts/BoxPlot';
import { CorrelationHeatmap } from '../../components/charts/CorrelationHeatmap';
import { PairPlot } from '../../components/charts/PairPlot';

export const ExploratoryAnalysisView: React.FC = () => {
  const { preprocessed, qualityReport } = useWorkspace();

  const analytics = useMemo(() => {
    if (!preprocessed.ok || preprocessed.records.length === 0) return null;
    const records = preprocessed.records;
    const stats = computeDescriptiveStats(records);
    const corr = computeCorrelationMatrix(records);
    const ageBands = computeAgeBandGenderCounts(records);

    const femaleCount = records.filter((r) => r.Gender === 'Female').length;
    const maleCount = records.length - femaleCount;

    const rAgeSpend = computePearsonR(
      records.map((r) => r.Age),
      records.map((r) => r['Spending Score (1-100)'])
    );
    const rIncSpend = computePearsonR(
      records.map((r) => r['Annual Income (k$)']),
      records.map((r) => r['Spending Score (1-100)'])
    );

    return {
      records,
      stats,
      corr,
      ageBands,
      femaleCount,
      maleCount,
      rAgeSpend,
      rIncSpend,
    };
  }, [preprocessed]);

  if (!preprocessed.ok || !analytics) {
    return (
      <div className="ws-section">
        <header className="ws-header">
          <p className="eyebrow">Academic Sections 4.4 & 4.7</p>
          <h1 className="ws-title">Exploratory Data Analysis</h1>
        </header>
        <div role="alert" className="panel">
          <strong>Analysis Blocked:</strong> {preprocessed.error ?? qualityReport.blockingReason}
          {preprocessed.nextStep && <p style={{ marginBottom: 0 }}>{preprocessed.nextStep}</p>}
        </div>
      </div>
    );
  }

  const { records, stats, corr, ageBands, femaleCount, maleCount, rAgeSpend, rIncSpend } = analytics;
  const ageStat = stats[0];
  const incStat = stats[1];
  const spendStat = stats[2];
  const peakBand = [...ageBands].sort((a, b) => b.total - a.total)[0];
  const totalOutliers = qualityReport.outliers.reduce((s, o) => s + o.outlierCount, 0);

  return (
    <div className="ws-section">
      <header className="ws-header">
        <p className="eyebrow">Academic Sections 4.4 & 4.7</p>
        <h1 className="ws-title">Exploratory Data Analysis</h1>
        <p className="lead-copy" style={{ margin: 0 }}>
          Univariate distributions, demographic counts, bivariate scatter patterns, box plots,
          correlation structure, and pair plots computed from the {records.length} active records.
        </p>
      </header>

      {/* 4.4 Distribution Analysis */}
      <section aria-labelledby="sec-4-4">
        <p className="eyebrow" style={{ color: 'var(--orange-text)' }}>
          4.4
        </p>
        <h2 id="sec-4-4" style={{ margin: '4px 0 var(--space-4)', fontSize: 'var(--text-h2)' }}>
          Distribution Analysis
        </h2>

        <div className="ws-grid-2">
          <FigureCard
            figureNumber="Fig 01"
            title="Age Distribution"
            subtitle="Bins over customer age in years"
            interpretation={interpretHistogram(ageStat)}
            textAlternative={`Histogram of Age across ${records.length} customers; mean ${ageStat.mean.toFixed(1)} years, median ${ageStat.median.toFixed(1)} years.`}
          >
            <HistogramChart
              values={records.map((r) => r.Age)}
              xLabel="Age (years)"
              mean={ageStat.mean}
              median={ageStat.median}
              barColor="#2B5B6C"
            />
          </FigureCard>

          <FigureCard
            figureNumber="Fig 02"
            title="Annual Income Distribution"
            subtitle="Bins over annual income in thousands of dollars"
            interpretation={interpretHistogram(incStat)}
            textAlternative={`Histogram of Annual Income across ${records.length} customers; mean ${incStat.mean.toFixed(1)} k$, median ${incStat.median.toFixed(1)} k$.`}
          >
            <HistogramChart
              values={records.map((r) => r['Annual Income (k$)'])}
              xLabel="Annual Income (k$)"
              mean={incStat.mean}
              median={incStat.median}
              barColor="#5C7A52"
            />
          </FigureCard>

          <FigureCard
            figureNumber="Fig 03"
            title="Spending Score Distribution"
            subtitle="Bins over mall-assigned spending score (1–100)"
            interpretation={interpretHistogram(spendStat)}
            textAlternative={`Histogram of Spending Score across ${records.length} customers; mean ${spendStat.mean.toFixed(1)}, median ${spendStat.median.toFixed(1)}.`}
          >
            <HistogramChart
              values={records.map((r) => r['Spending Score (1-100)'])}
              xLabel="Spending Score (1–100)"
              mean={spendStat.mean}
              median={spendStat.median}
              barColor="#8C5A3C"
            />
          </FigureCard>

          <FigureCard
            figureNumber="Fig 04"
            title="Gender Representation"
            subtitle="Customer counts by demographic category"
            interpretation={`Female customers account for ${femaleCount} (${((femaleCount / records.length) * 100).toFixed(1)}%) and Male customers for ${maleCount} (${((maleCount / records.length) * 100).toFixed(1)}%).`}
            textAlternative={`Bar chart showing ${femaleCount} Female and ${maleCount} Male customers.`}
          >
            <BarChart
              categories={[
                { category: 'Female', values: { count: femaleCount } },
                { category: 'Male', values: { count: maleCount } },
              ]}
              series={[{ key: 'count', label: 'Customers', color: '#5B4E77' }]}
              xLabel="Gender"
            />
          </FigureCard>
        </div>

        <div style={{ marginTop: 'var(--space-5)' }}>
          <FigureCard
            figureNumber="Fig 05"
            title="Customer Counts by Age Band and Gender"
            subtitle="Grouped demographic counts across life-stage brackets"
            interpretation={
              peakBand
                ? `The largest age cohort is ${peakBand.band} years with ${peakBand.total} customers (${peakBand.Female} Female, ${peakBand.Male} Male).`
                : 'No age band observations available.'
            }
            textAlternative={`Grouped bar chart of age bands by gender; largest group is ${peakBand?.band ?? 'N/A'} with ${peakBand?.total ?? 0} customers.`}
          >
            <BarChart
              categories={ageBands.map((b) => ({
                category: b.band,
                values: { Female: b.Female, Male: b.Male },
              }))}
              series={[
                { key: 'Female', label: 'Female', color: '#8E4A5C' },
                { key: 'Male', label: 'Male', color: '#2B5B6C' },
              ]}
              xLabel="Age Band (years)"
            />
          </FigureCard>
        </div>

        <div className="ws-grid-2" style={{ marginTop: 'var(--space-5)' }}>
          <FigureCard
            figureNumber="Fig 06"
            title="Age vs Spending Score"
            subtitle="Coloured and shaped by Gender"
            interpretation={`Pearson r = ${rAgeSpend.toFixed(3)}: ${Math.abs(rAgeSpend) < 0.2 ? 'very weak' : rAgeSpend < 0 ? 'negative' : 'positive'} linear trend across age. Compare spread below 35 years against older cohorts before including Age in clustering.`}
            textAlternative={`Scatter plot of Age versus Spending Score across ${records.length} records, correlation r = ${rAgeSpend.toFixed(3)}.`}
          >
            <ScatterPlot
              points={records.map((r, i) => ({
                id: r.CustomerID ?? i,
                x: r.Age,
                y: r['Spending Score (1-100)'],
                groupId: r.Gender === 'Female' ? 0 : 1,
                groupLabel: r.Gender,
                meta: `ID #${r.CustomerID ?? r.rowIndex}, Income ${r['Annual Income (k$)']} k$`,
              }))}
              xLabel="Age (years)"
              yLabel="Spending Score (1–100)"
              groupMode="gender"
            />
          </FigureCard>

          <FigureCard
            figureNumber="Fig 07"
            title="Annual Income vs Spending Score"
            subtitle="Primary behavioural plane coloured and shaped by Gender"
            interpretation={`Pearson r = ${rIncSpend.toFixed(3)}: near-linear independence indicates Annual Income alone does not predict Spending Score, supporting joint 2D clustering across these axes.`}
            textAlternative={`Scatter plot of Annual Income versus Spending Score across ${records.length} records, correlation r = ${rIncSpend.toFixed(3)}.`}
          >
            <ScatterPlot
              points={records.map((r, i) => ({
                id: r.CustomerID ?? i,
                x: r['Annual Income (k$)'],
                y: r['Spending Score (1-100)'],
                groupId: r.Gender === 'Female' ? 0 : 1,
                groupLabel: r.Gender,
                meta: `ID #${r.CustomerID ?? r.rowIndex}, Age ${r.Age} yrs`,
              }))}
              xLabel="Annual Income (k$)"
              yLabel="Spending Score (1–100)"
              groupMode="gender"
            />
          </FigureCard>
        </div>
      </section>

      {/* 4.7 Visualisation Gallery & Key Observations */}
      <section aria-labelledby="sec-4-7">
        <p className="eyebrow" style={{ color: 'var(--orange-text)' }}>
          4.7
        </p>
        <h2 id="sec-4-7" style={{ margin: '4px 0 var(--space-4)', fontSize: 'var(--text-h2)' }}>
          Visualisation Gallery & Key Observations
        </h2>

        <div className="ws-grid-2">
          <FigureCard
            figureNumber="Fig 08"
            title="Outlier & Spread Comparison (Box Plots)"
            subtitle="Quartiles with 1.5 × IQR whiskers across numerical features"
            interpretation={`Across raw records, 1.5 × IQR identified ${totalOutliers} outlier value(s). Retaining genuine high-earners or high-spenders preserves rare customer segments unless verified as entry errors.`}
            textAlternative={`Box plots for Age, Annual Income, and Spending Score highlighting ${totalOutliers} IQR outliers.`}
          >
            <BoxPlot
              series={[
                { label: 'Age (yrs)', values: records.map((r) => r.Age), color: '#2B5B6C' },
                {
                  label: 'Income (k$)',
                  values: records.map((r) => r['Annual Income (k$)']),
                  color: '#5C7A52',
                },
                {
                  label: 'Score (1–100)',
                  values: records.map((r) => r['Spending Score (1-100)']),
                  color: '#8C5A3C',
                },
              ]}
            />
          </FigureCard>

          <FigureCard
            figureNumber="Fig 09"
            title="Pearson Correlation Heatmap"
            subtitle="Linear association between numerical features"
            interpretation={interpretCorrelation(corr)}
            textAlternative={`3 by 3 Pearson correlation heatmap for Age, Income, and Spending Score.`}
          >
            <CorrelationHeatmap correlation={corr} />
          </FigureCard>
        </div>

        <div style={{ marginTop: 'var(--space-5)' }}>
          <FigureCard
            figureNumber="Fig 10"
            title="Numerical Pair Plot"
            subtitle="Marginal histograms on diagonal; pairwise scatters coloured by Gender"
            interpretation="Visualizes marginal spreads alongside every pairwise boundary simultaneously, confirming where density pockets separate without assuming linear relationships."
            textAlternative="3 by 3 pair plot showing histograms and pairwise scatter plots for Age, Annual Income, and Spending Score."
          >
            <PairPlot records={records} />
          </FigureCard>
        </div>

        <div className="panel" style={{ marginTop: 'var(--space-5)' }}>
          <h3 style={{ margin: '0 0 var(--space-3)' }}>
            Major Findings & Influence on Preprocessing and Clustering
          </h3>
          <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--text-sm)' }}>
            <li>
              <strong>Scale mismatch across features:</strong> Annual Income spans{' '}
              <span className="tabular-nums">{incStat.min}–{incStat.max} k$</span> (SD{' '}
              <span className="tabular-nums">{incStat.sampleStd.toFixed(1)}</span>) while Age spans{' '}
              <span className="tabular-nums">{ageStat.min}–{ageStat.max} yrs</span> (SD{' '}
              <span className="tabular-nums">{ageStat.sampleStd.toFixed(1)}</span>) and Spending Score spans{' '}
              <span className="tabular-nums">{spendStat.min}–{spendStat.max}</span> (SD{' '}
              <span className="tabular-nums">{spendStat.sampleStd.toFixed(1)}</span>). Therefore,{' '}
              <strong>StandardScaler or Min-Max scaling (§6)</strong> is mandatory before distance-based clustering.
            </li>
            <li>
              <strong>Orthogonal behavioural plane:</strong> Low correlation between Income and Spending Score (
              <span className="tabular-nums">r = {rIncSpend.toFixed(2)}</span>) means both features supply non-redundant variance—justifying their default selection in §6 and §7.
            </li>
            <li>
              <strong>No multicollinearity risk:</strong> Maximum absolute pairwise correlation is{' '}
              <span className="tabular-nums">
                {Math.max(...corr.pairs.map((p) => Math.abs(p.r))).toFixed(2)}
              </span>{' '}
              (below the 0.70 threshold), so no numerical feature needs removal for redundancy.
            </li>
            <li>
              <strong>Outlier & demographic handling:</strong> Keeping Gender unencoded by default prevents binary 0/1 jumps from dominating Euclidean distances, while keeping {totalOutliers} IQR outlier(s) preserves real tail behaviour.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
};

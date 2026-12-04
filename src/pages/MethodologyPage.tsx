import React from 'react';
import { useRouter } from '../router/HashRouter';
import { useWorkspace } from '../state/WorkspaceContext';
import { SampleBanner } from '../components/layout/SampleBanner';
import { HeroClusterPlot } from '../components/charts/HeroClusterPlot';
import './MethodologyPage.css';

interface JourneyStep {
  num: string;
  title: string;
  detail: string;
  path: string;
}

const ANALYTICAL_JOURNEY: JourneyStep[] = [
  {
    num: '01',
    title: 'Dataset Overview',
    detail: 'Source metadata, attribute classification, and target framing (§4.1–4.3)',
    path: '/workspace/dataset',
  },
  {
    num: '02',
    title: 'Exploratory Analysis',
    detail: 'Age, income, and spending score distributions & pair plots (§4.4, §4.7)',
    path: '/workspace/eda',
  },
  {
    num: '03',
    title: 'Data Quality',
    detail: 'Missingness, duplicate IDs, category integrity, and 1.5×IQR outliers (§4.6)',
    path: '/workspace/quality',
  },
  {
    num: '04',
    title: 'Preprocessing',
    detail: 'Missing handling, deduplication, and explicit outlier rules (§6)',
    path: '/workspace/features',
  },
  {
    num: '05',
    title: 'Feature Scaling',
    detail: 'Descriptive statistics, Pearson matrix, and StandardScaler / Min-Max (§4.5, §6)',
    path: '/workspace/features',
  },
  {
    num: '06',
    title: 'K-Means',
    detail: 'k-means++ restarts, WCSS elbow curve, and silhouette-guided selection (§7)',
    path: '/workspace/clustering',
  },
  {
    num: '07',
    title: 'Hierarchical Clustering',
    detail: 'Agglomerative linkage (Ward, complete, average, single) & dendrogram (§7)',
    path: '/workspace/clustering',
  },
  {
    num: '08',
    title: 'Evaluation',
    detail: 'Silhouette, Davies-Bouldin, Calinski-Harabasz, and Adjusted Rand Index (§8)',
    path: '/workspace/evaluation',
  },
  {
    num: '09',
    title: 'Customer Profiling',
    detail: '±0.5 SD rule-based segment naming and population comparisons (§9)',
    path: '/workspace/segments',
  },
  {
    num: '10',
    title: 'Marketing Recommendations',
    detail: 'Evidence-linked hypotheses, KPIs, and experiments to validate (§10)',
    path: '/workspace/insights',
  },
];

export const MethodologyPage: React.FC = () => {
  const { navigate } = useRouter();
  const {
    metadata,
    preprocessed,
    clusteringResult,
    selectedClusterId,
    setSelectedClusterId,
  } = useWorkspace();

  return (
    <div className="methodology-page">
      <SampleBanner />

      <header className="methodology-header">
        <div className="methodology-header-inner">
          <a
            href="#/"
            className="methodology-brand"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
          >
            <span className="methodology-brand-dot" aria-hidden="true" />
            <span>SEGMENT. · Methodology</span>
          </a>

          <nav className="methodology-nav" aria-label="Methodology navigation">
            <a
              href="#/"
              className="methodology-nav-link methodology-nav-link--hide-sm"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
            >
              Landing Hero
            </a>
            <a
              href="#/workspace/overview"
              className="btn btn-primary"
              onClick={(e) => {
                e.preventDefault();
                navigate('/workspace/overview');
              }}
            >
              Open Analytics Workspace
            </a>
          </nav>
        </div>
      </header>

      <main id="main-content">
        <section id="introduction" className="methodology-section">
          <div className="intro-asymmetric">
            <div>
              <p className="eyebrow">01 · Problem Framing</p>
              <h1
                className="font-display"
                style={{ fontSize: 'var(--text-h1)', margin: 'var(--space-3) 0 var(--space-4)' }}
              >
                UNDERSTANDING
                <br />
                CUSTOMER BEHAVIOUR.
              </h1>
              <p className="lead-copy">
                Treating every mall visitor as a single average shopper obscures meaningful differences
                between high-capacity savers, high-spending younger cohorts, and value-driven buyers.
                Because the dataset contains no predefined target variable, unsupervised clustering
                discovers structure directly from observed spending and income distributions—keeping
                identifiers like CustomerID strictly outside the distance geometry.
              </p>

              <div style={{ marginTop: 'var(--space-5)' }}>
                <HeroClusterPlot
                  preprocessed={preprocessed}
                  clusteringResult={clusteringResult}
                  isSample={metadata.isSample}
                  selectedClusterId={selectedClusterId}
                  onSelectCluster={setSelectedClusterId}
                />
              </div>
            </div>

            <div className="intro-objectives">
              <article className="objective-card">
                <span className="objective-num tabular-nums">01</span>
                <div>
                  <h2 style={{ margin: '0 0 var(--space-1)', fontSize: 'var(--text-h3)' }}>
                    Discover Patterns
                  </h2>
                  <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                    Explore demographic and spending characteristics across distributions,
                    correlations, gender splits, and 1.5×IQR outlier checks.
                  </p>
                </div>
              </article>

              <article className="objective-card objective-card--offset">
                <span className="objective-num tabular-nums">02</span>
                <div>
                  <h2 style={{ margin: '0 0 var(--space-1)', fontSize: 'var(--text-h3)' }}>
                    Identify Segments
                  </h2>
                  <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                    Apply K-Means and Agglomerative Hierarchical Clustering on standardized
                    features, comparing internal validity and between-method agreement.
                  </p>
                </div>
              </article>

              <article className="objective-card">
                <span className="objective-num tabular-nums">03</span>
                <div>
                  <h2 style={{ margin: '0 0 var(--space-1)', fontSize: 'var(--text-h3)' }}>
                    Drive Decisions
                  </h2>
                  <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                    Develop testable, hypothesis-framed marketing strategies, channels, and KPIs
                    grounded strictly in observed segment figures and stated limitations.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="journey" className="methodology-section">
          <p className="eyebrow">02 · Analytical Journey</p>
          <h2
            className="font-display"
            style={{ fontSize: 'var(--text-h1)', margin: 'var(--space-3) 0 var(--space-3)' }}
          >
            TEN RIGOROUS STAGES.
          </h2>
          <p className="lead-copy">
            Each stage below opens directly into its interactive workspace view—computed live from
            your active CSV or sample dataset in your browser.
          </p>

          <ol className="journey-list">
            {ANALYTICAL_JOURNEY.map((step) => (
              <li key={step.num}>
                <a
                  href={`#${step.path}`}
                  className="journey-item-link"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(step.path);
                  }}
                >
                  <div>
                    <span className="journey-step-num tabular-nums">STEP {step.num}</span>
                    <div style={{ fontWeight: 700, fontSize: 'var(--text-body)', marginTop: 2 }}>
                      {step.title}
                    </div>
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                      {step.detail}
                    </div>
                  </div>
                  <span className="journey-arrow" aria-hidden="true">
                    →
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </section>

        <section className="methodology-section" style={{ borderTop: 'none', paddingTop: 0 }}>
          <div className="transition-section">
            <div>
              <p className="eyebrow" style={{ color: '#D5CFC7' }}>
                03 · Interactive Analytics Studio
              </p>
              <h2 className="transition-headline">
                FROM RAW DATA
                <br />
                TO REAL INSIGHTS.
              </h2>
            </div>

            <a
              href="#/workspace/overview"
              className="btn btn-accent"
              onClick={(e) => {
                e.preventDefault();
                navigate('/workspace/overview');
              }}
            >
              Open Analytics Workspace
            </a>
          </div>
        </section>
      </main>
    </div>
  );
};

import React, { Suspense, lazy, useEffect } from 'react';
import { WorkspaceShell } from '../../components/layout/WorkspaceShell';
import { SampleBanner } from '../../components/layout/SampleBanner';
import { WORKSPACE_ROUTES, getWorkspaceRoute } from '../../router/routes';
import { useRouter } from '../../router/HashRouter';
import './workspace.css';

const OverviewView = lazy(() =>
  import('./OverviewView').then((m) => ({ default: m.OverviewView }))
);
const DatasetOverviewView = lazy(() =>
  import('./DatasetOverviewView').then((m) => ({ default: m.DatasetOverviewView }))
);
const ExploratoryAnalysisView = lazy(() =>
  import('./ExploratoryAnalysisView').then((m) => ({ default: m.ExploratoryAnalysisView }))
);
const DataQualityView = lazy(() =>
  import('./DataQualityView').then((m) => ({ default: m.DataQualityView }))
);
const FeatureAnalysisView = lazy(() =>
  import('./FeatureAnalysisView').then((m) => ({ default: m.FeatureAnalysisView }))
);
const ClusteringView = lazy(() =>
  import('./ClusteringView').then((m) => ({ default: m.ClusteringView }))
);
const ClusterEvaluationView = lazy(() =>
  import('./ClusterEvaluationView').then((m) => ({ default: m.ClusterEvaluationView }))
);
const CustomerSegmentsView = lazy(() =>
  import('./CustomerSegmentsView').then((m) => ({ default: m.CustomerSegmentsView }))
);
const InsightsRecommendationsView = lazy(() =>
  import('./InsightsRecommendationsView').then((m) => ({ default: m.InsightsRecommendationsView }))
);

const WorkspaceApp: React.FC = () => {
  const { path } = useRouter();
  const route = getWorkspaceRoute(path) ?? WORKSPACE_ROUTES[0];

  useEffect(() => {
    const preloadViews = () => {
      void import('./OverviewView');
      void import('./DatasetOverviewView');
      void import('./ExploratoryAnalysisView');
      void import('./DataQualityView');
      void import('./FeatureAnalysisView');
      void import('./ClusteringView');
      void import('./ClusterEvaluationView');
      void import('./CustomerSegmentsView');
      void import('./InsightsRecommendationsView');
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(preloadViews, { timeout: 1200 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(preloadViews, 400);
    return () => window.clearTimeout(timer);
  }, []);

  const renderView = () => {
    switch (route.id) {
      case 'overview':
        return <OverviewView />;
      case 'dataset':
        return <DatasetOverviewView />;
      case 'eda':
        return <ExploratoryAnalysisView />;
      case 'quality':
        return <DataQualityView />;
      case 'features':
        return <FeatureAnalysisView />;
      case 'clustering':
        return <ClusteringView />;
      case 'evaluation':
        return <ClusterEvaluationView />;
      case 'segments':
        return <CustomerSegmentsView />;
      case 'insights':
        return <InsightsRecommendationsView />;
      default:
        return <OverviewView />;
    }
  };

  return (
    <WorkspaceShell topSlot={<SampleBanner compact />}>
      <div key={route.id} className="ws-view-enter">
        <Suspense
          fallback={
            <div role="status" aria-live="polite" className="panel" style={{ minHeight: 160 }}>
              Loading {route.label}…
            </div>
          }
        >
          {renderView()}
        </Suspense>
      </div>
    </WorkspaceShell>
  );
};

export default WorkspaceApp;

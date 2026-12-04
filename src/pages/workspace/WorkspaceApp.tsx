import React from 'react';
import { WorkspaceShell } from '../../components/layout/WorkspaceShell';
import { SampleBanner } from '../../components/layout/SampleBanner';
import { WORKSPACE_ROUTES, getWorkspaceRoute } from '../../router/routes';
import { useRouter } from '../../router/HashRouter';
import { OverviewView } from './OverviewView';
import { DatasetOverviewView } from './DatasetOverviewView';
import { ExploratoryAnalysisView } from './ExploratoryAnalysisView';
import { DataQualityView } from './DataQualityView';
import { FeatureAnalysisView } from './FeatureAnalysisView';
import { ClusteringView } from './ClusteringView';
import { ClusterEvaluationView } from './ClusterEvaluationView';
import { CustomerSegmentsView } from './CustomerSegmentsView';
import { InsightsRecommendationsView } from './InsightsRecommendationsView';
import './workspace.css';

const WorkspaceApp: React.FC = () => {
  const { path } = useRouter();
  const route = getWorkspaceRoute(path) ?? WORKSPACE_ROUTES[0];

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
      <div key={route.id} className="route-stage is-entering">
        {renderView()}
      </div>
    </WorkspaceShell>
  );
};

export default WorkspaceApp;

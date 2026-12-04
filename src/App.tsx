import React, { Suspense, lazy } from 'react';
import { HashRouterProvider, useRouter } from './router/HashRouter';
import { WorkspaceProvider } from './state/WorkspaceContext';
import { LANDING_PATH, METHODOLOGY_PATH } from './router/routes';
import { LandingPage } from './pages/LandingPage';
import { MethodologyPage } from './pages/MethodologyPage';

const WorkspaceApp = lazy(() => import('./pages/workspace/WorkspaceApp'));

const AppContent: React.FC = () => {
  const { path, transitionState, transitionTarget } = useRouter();

  const stageClass =
    transitionState === 'leaving'
      ? 'route-stage is-leaving'
      : transitionState === 'entering'
        ? 'route-stage is-entering'
        : 'route-stage';

  const veilTone =
    (transitionTarget ?? path) === LANDING_PATH ? 'route-veil--dark' : 'route-veil--warm';
  const veilActive = transitionState === 'leaving';

  let content: React.ReactNode;
  if (path === LANDING_PATH) {
    content = <LandingPage />;
  } else if (path === METHODOLOGY_PATH) {
    content = <MethodologyPage />;
  } else {
    content = (
      <Suspense
        fallback={
          <div
            role="status"
            aria-live="polite"
            style={{
              minHeight: '100vh',
              display: 'grid',
              placeItems: 'center',
              backgroundColor: 'var(--bg-page)',
              color: 'var(--ink)',
              fontFamily: 'var(--font-ui)',
              fontWeight: 600,
            }}
          >
            Loading Analytics Workspace…
          </div>
        }
      >
        <WorkspaceApp />
      </Suspense>
    );
  }

  const routeAreaKey =
    path === LANDING_PATH ? 'landing' : path === METHODOLOGY_PATH ? 'methodology' : 'workspace';

  return (
    <>
      <div key={routeAreaKey} className={stageClass}>
        {content}
      </div>
      <div
        aria-hidden="true"
        className={`route-veil ${veilTone} ${veilActive ? 'is-active' : ''}`}
      />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <HashRouterProvider>
      <WorkspaceProvider>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <AppContent />
      </WorkspaceProvider>
    </HashRouterProvider>
  );
};

export default App;

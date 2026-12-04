import React, { useEffect, useRef, useState } from 'react';
import { LANDING_PATH, WORKSPACE_ROUTES, getWorkspaceRoute } from '../../router/routes';
import { useRouter } from '../../router/HashRouter';
import './WorkspaceShell.css';

interface WorkspaceShellProps {
  topSlot?: React.ReactNode;
  sidebarFooterSlot?: React.ReactNode;
  children: React.ReactNode;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  topSlot,
  sidebarFooterSlot,
  children,
}) => {
  const { path, navigate } = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const openBtnRef = useRef<HTMLButtonElement | null>(null);
  const currentRoute = getWorkspaceRoute(path);

  useEffect(() => {
    setDrawerOpen(false);
  }, [path]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        openBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, targetPath: string) => {
    e.preventDefault();
    navigate(targetPath);
    setDrawerOpen(false);
  };

  return (
    <div className="workspace-shell">
      <div
        className={`drawer-backdrop no-print ${drawerOpen ? 'is-open' : ''}`}
        aria-hidden="true"
        onClick={() => setDrawerOpen(false)}
      />

      <aside
        id="workspace-sidebar"
        className={`workspace-sidebar no-print ${drawerOpen ? 'is-open' : ''}`}
        aria-label="Workspace navigation"
      >
        <div>
          <div className="sidebar-brand">
            <div className="sidebar-brand-row">
              <a
                href={`#${LANDING_PATH}`}
                className="sidebar-brand-link"
                onClick={(e) => handleNavClick(e, LANDING_PATH)}
              >
                <span className="sidebar-brand-mark" aria-hidden="true" />
                <span>Mall Segmentation</span>
              </a>
              <button
                ref={closeBtnRef}
                type="button"
                className="sidebar-close-btn"
                aria-label="Close navigation menu"
                onClick={() => {
                  setDrawerOpen(false);
                  openBtnRef.current?.focus();
                }}
              >
                ✕
              </button>
            </div>
            <p className="sidebar-subtitle">Unsupervised ML Studio · Client-side</p>
          </div>

          <nav aria-label="Analytical views">
            <ul className="sidebar-nav-list">
              {WORKSPACE_ROUTES.map((route) => {
                const isActive = path === route.path;
                return (
                  <li key={route.id}>
                    <a
                      href={`#${route.path}`}
                      className="sidebar-nav-link"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={(e) => handleNavClick(e, route.path)}
                    >
                      <span>{route.label}</span>
                      {route.academicRef && (
                        <span className="sidebar-nav-ref">{route.academicRef}</span>
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="sidebar-footer">
          {sidebarFooterSlot}
          <a
            href="#/methodology"
            className="btn btn-secondary"
            onClick={(e) => handleNavClick(e, '/methodology')}
          >
            Methodology
          </a>
          <a
            href={`#${LANDING_PATH}`}
            className="btn btn-secondary"
            onClick={(e) => handleNavClick(e, LANDING_PATH)}
          >
            Back to Hero
          </a>
        </div>
      </aside>

      <div className="workspace-main-column">
        <header className="workspace-mobile-bar no-print">
          <button
            ref={openBtnRef}
            type="button"
            className="workspace-menu-btn"
            aria-expanded={drawerOpen}
            aria-controls="workspace-sidebar"
            onClick={() => {
              setDrawerOpen(true);
              requestAnimationFrame(() => closeBtnRef.current?.focus());
            }}
          >
            <span aria-hidden="true">☰</span>
            <span>Menu</span>
          </button>
          <span className="font-ui" style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
            {currentRoute?.label ?? 'Workspace'}
          </span>
          <a
            href={`#${LANDING_PATH}`}
            className="font-ui"
            style={{ fontSize: 'var(--text-xs)', fontWeight: 600, minHeight: '44px', display: 'inline-flex', alignItems: 'center' }}
            onClick={(e) => handleNavClick(e, LANDING_PATH)}
          >
            Home
          </a>
        </header>

        {topSlot}

        <main id="main-content" className="workspace-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
};

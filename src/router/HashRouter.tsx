import React, { createContext, startTransition, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { LANDING_PATH, METHODOLOGY_PATH, parseHashRoute } from './routes';

export type RouteTransitionState = 'idle' | 'leaving' | 'entering';

interface RouterContextValue {
  path: string;
  isWorkspace: boolean;
  transitionState: RouteTransitionState;
  transitionTarget: string | null;
  navigate: (to: string, options?: { scrollToId?: string }) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const HashRouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [path, setPath] = useState<string>(() =>
    parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '')
  );
  const [transitionState, setTransitionState] = useState<RouteTransitionState>('idle');
  const [transitionTarget, setTransitionTarget] = useState<string | null>(null);

  const leaveTimerRef = useRef<number | null>(null);
  const enterTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    if (enterTimerRef.current !== null) {
      window.clearTimeout(enterTimerRef.current);
      enterTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHashChange = () => {
      setPath(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      clearTimers();
    };
  }, [clearTimers]);

  const navigate = useCallback(
    (to: string, options?: { scrollToId?: string }) => {
      const normalized = parseHashRoute(to.startsWith('/') ? to : `/${to}`);
      const targetHash = `#${normalized}`;

      const finalizeNavigation = () => {
        if (window.location.hash !== targetHash) {
          window.location.hash = targetHash;
        } else {
          setPath(normalized);
        }

        if (options?.scrollToId) {
          requestAnimationFrame(() => {
            const el = document.getElementById(options.scrollToId!);
            if (el) {
              el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
            }
          });
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      };

      // If staying on same route, navigating within workspace views, or reduced motion is enabled, switch immediately
      // (inner workspace view content still plays its gentle enter animation without flickering the sidebar)
      const bothWorkspace =
        path !== LANDING_PATH &&
        path !== METHODOLOGY_PATH &&
        normalized !== LANDING_PATH &&
        normalized !== METHODOLOGY_PATH;

      if (normalized === path || bothWorkspace || prefersReducedMotion()) {
        clearTimers();
        setTransitionState('idle');
        setTransitionTarget(null);
        startTransition(() => {
          finalizeNavigation();
        });
        return;
      }

      // Preload workspace chunk during exit animation when heading to workspace
      if (normalized !== LANDING_PATH && normalized !== METHODOLOGY_PATH) {
        void import('../pages/workspace/WorkspaceApp');
      }

      clearTimers();
      setTransitionTarget(normalized);
      setTransitionState('leaving');

      leaveTimerRef.current = window.setTimeout(() => {
        startTransition(() => {
          finalizeNavigation();
          setTransitionState('entering');
        });

        enterTimerRef.current = window.setTimeout(() => {
          setTransitionState('idle');
          setTransitionTarget(null);
        }, 340);
      }, 210);
    },
    [path, clearTimers]
  );

  const isWorkspace = path !== LANDING_PATH && path !== METHODOLOGY_PATH;

  return (
    <RouterContext.Provider
      value={{ path, isWorkspace, transitionState, transitionTarget, navigate }}
    >
      {children}
    </RouterContext.Provider>
  );
};

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used inside HashRouterProvider');
  }
  return ctx;
}

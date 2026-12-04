import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Menu,
  Network,
  Play,
  Search,
  Table,
  Users,
  X,
} from 'lucide-react';
import { useRouter } from '../router/HashRouter';
import { METHODOLOGY_PATH, WORKSPACE_ROUTES } from '../router/routes';
import { useWorkspace } from '../state/WorkspaceContext';
import { useReducedMotion } from '../hooks/useReducedMotion';
import './LandingPage.css';

const HERO_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260406_094145_4a271a6c-3869-4f1c-8aa7-aeb0cb227994.mp4';

const NAV_ITEMS = [
  { label: 'Overview', path: '/workspace/overview', delay: '100ms' },
  { label: 'Dataset', path: '/workspace/dataset', delay: '150ms' },
  { label: 'Clustering', path: '/workspace/clustering', delay: '200ms' },
  { label: 'Segments', path: '/workspace/segments', delay: '250ms' },
  { label: 'Insights', path: '/workspace/insights', delay: '300ms' },
];

const HERO_SLIDES = [
  {
    title: 'Mall Customer Segmentation.',
    description:
      'Discover the hidden patterns behind customer behaviour through unsupervised machine learning.',
  },
  {
    title: 'Discover Patterns.',
    description: 'Explore demographic and spending characteristics.',
  },
  {
    title: 'Identify Segments.',
    description: 'Apply K-Means and Hierarchical Clustering.',
  },
  {
    title: 'Drive Decisions.',
    description: 'Turn customer groups into marketing strategies.',
  },
];

interface SearchTarget {
  id: string;
  title: string;
  path: string;
  category: string;
  description: string;
  keywords: string;
  clusterId?: number;
}

export const LandingPage: React.FC = () => {
  const { navigate } = useRouter();
  const { rawRows, metadata, clusteringResult, setSelectedClusterId } = useWorkspace();
  const reducedMotion = useReducedMotion();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const searchBtnRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const prefetchedRef = useRef(false);

  const [videoFailed, setVideoFailed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchIdx, setActiveSearchIdx] = useState(0);
  const [slideIndex, setSlideIndex] = useState(0);
  const [hasCycled, setHasCycled] = useState(false);

  const prefetchWorkspace = () => {
    if (prefetchedRef.current) return;
    prefetchedRef.current = true;
    void import('./workspace/WorkspaceApp');
    void import('./workspace/OverviewView');
  };

  useEffect(() => {
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(prefetchWorkspace, { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetchWorkspace, 900);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!searchOpen && !mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [searchOpen, mobileMenuOpen]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (reducedMotion) {
      video.pause();
    } else {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Ignore autoplay promise rejection if browser blocks playback
        });
      }
    }
  }, [reducedMotion]);

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery('');
    setActiveSearchIdx(0);
    requestAnimationFrame(() => searchBtnRef.current?.focus());
  };

  useEffect(() => {
    if (!searchOpen && !mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (searchOpen) {
          closeSearch();
        }
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, mobileMenuOpen]);

  useEffect(() => {
    if (searchOpen) {
      setActiveSearchIdx(0);
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [searchOpen]);

  const allSearchTargets = useMemo<SearchTarget[]>(() => {
    const items: SearchTarget[] = [
      {
        id: 'methodology',
        title: 'Methodology & Analytical Journey',
        path: METHODOLOGY_PATH,
        category: 'Methodology (§3.2)',
        description: 'Project framing, three core objectives, live cluster map, and 10-stage pipeline.',
        keywords: 'methodology objectives discover patterns identify segments drive decisions',
      },
      ...WORKSPACE_ROUTES.map((r) => ({
        id: r.id,
        title: r.label,
        path: r.path,
        category: r.academicRef ? `Section ${r.academicRef}` : 'Workspace',
        description: r.description,
        keywords: `${r.label} ${r.description} ${r.academicRef ?? ''} kmeans hierarchical dendrogram elbow silhouette iqr pearson standardscaler minmax gender`,
      })),
    ];

    if (clusteringResult?.ok) {
      for (let c = 0; c < clusteringResult.kmeans.k; c++) {
        const size = clusteringResult.kmeans.clusterSizes[c] ?? 0;
        const center = clusteringResult.kmeans.centroidsOriginal[c];
        items.push({
          id: `cluster-${c}`,
          title: `Cluster ${c} (${size} customers)`,
          path: '/workspace/segments',
          category: 'Live Segment',
          description: `Mean Age ${(center?.Age ?? 0).toFixed(1)} yrs · Mean Income ${(center?.['Annual Income (k$)'] ?? 0).toFixed(1)} k$ · Mean Score ${(center?.['Spending Score (1-100)'] ?? 0).toFixed(1)}`,
          keywords: `cluster ${c} c${c} segment profile`,
          clusterId: c,
        });
      }
    }

    return items;
  }, [clusteringResult]);

  const searchableTargets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allSearchTargets;
    return allSearchTargets.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [allSearchTargets, searchQuery]);

  useEffect(() => {
    setActiveSearchIdx(0);
  }, [searchQuery]);

  const currentSlide = HERO_SLIDES[slideIndex];

  const handlePrev = () => {
    setHasCycled(true);
    setSlideIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const handleNext = () => {
    setHasCycled(true);
    setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const openSearchTarget = (target: SearchTarget) => {
    if (target.clusterId !== undefined) {
      setSelectedClusterId(target.clusterId);
    }
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setSearchQuery('');
    navigate(target.path);
  };

  const handleRouteLink = (e: React.MouseEvent, targetPath: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setSearchOpen(false);
    navigate(targetPath);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (searchableTargets.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSearchIdx((prev) => (prev + 1) % searchableTargets.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSearchIdx((prev) => (prev - 1 + searchableTargets.length) % searchableTargets.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = searchableTargets[activeSearchIdx] ?? searchableTargets[0];
      if (target) openSearchTarget(target);
    }
  };

  return (
    <div className="landing-inter relative min-h-[100dvh] w-full bg-black text-white flex flex-col justify-between overflow-x-clip">
      {/* Background Video (z-index 0) */}
      {!videoFailed && (
        <video
          ref={videoRef}
          autoPlay={!reducedMotion}
          loop
          muted
          playsInline
          onError={() => setVideoFailed(true)}
          className="fixed inset-0 w-full h-full object-cover z-0 pointer-events-none landing-video-layer"
          src={HERO_VIDEO_URL}
        />
      )}

      {/* Bottom Blur Overlay (z-index 1, no dark gradient overlay) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[1] pointer-events-none backdrop-blur-xl landing-bottom-blur"
      />

      {/* Navbar */}
      <header className="relative z-50 flex items-center justify-between px-4 sm:px-6 md:px-12 py-4 md:py-6">
        <a
          href="#/"
          onClick={(e) => handleRouteLink(e, '/')}
          className="h-8 md:h-10 inline-flex items-center text-white font-semibold tracking-tight text-lg md:text-xl no-underline animate-blur-fade-up"
          style={{ animationDelay: '0ms' }}
        >
          SEGMENT.
        </a>

        {/* Desktop Centre Nav */}
        <nav aria-label="Primary workspace shortcuts" className="hidden lg:flex items-center gap-8">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.path}
              href={`#${item.path}`}
              onPointerEnter={prefetchWorkspace}
              onFocus={prefetchWorkspace}
              onClick={(e) => handleRouteLink(e, item.path)}
              className="text-sm text-white hover:text-gray-300 transition-colors no-underline animate-blur-fade-up min-h-[44px] inline-flex items-center"
              style={{ animationDelay: `${Number.parseInt(item.delay, 10) * 0.6}ms` }}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-3">
          <button
            ref={searchBtnRef}
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden sm:inline-flex items-center justify-center gap-2 rounded-full liquid-glass px-5 h-11 text-sm font-medium text-white hover:bg-white/10 transition-colors cursor-pointer animate-blur-fade-up"
            style={{ animationDelay: '210ms' }}
            aria-label="Search workspace views and segments"
          >
            <Search size={18} aria-hidden="true" />
            <span>Search</span>
          </button>

          {/* Mobile Hamburger (< lg) */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden w-11 h-11 rounded-full liquid-glass inline-flex items-center justify-center relative text-white cursor-pointer animate-blur-fade-up"
            style={{ animationDelay: '210ms' }}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-menu"
          >
            <Menu
              size={18}
              aria-hidden="true"
              className={`absolute transition-[transform,opacity] duration-250 ease-out transform-gpu ${
                mobileMenuOpen ? 'rotate-90 opacity-0 scale-75' : 'rotate-0 opacity-100 scale-100'
              }`}
            />
            <X
              size={18}
              aria-hidden="true"
              className={`absolute transition-[transform,opacity] duration-250 ease-out transform-gpu ${
                mobileMenuOpen ? 'rotate-0 opacity-100 scale-100' : '-rotate-90 opacity-0 scale-75'
              }`}
            />
          </button>
        </div>
      </header>

      {/* Mobile Menu (< lg) */}
      <div
        id="landing-mobile-menu"
        aria-hidden={!mobileMenuOpen}
        className={`lg:hidden fixed top-[72px] left-3 right-3 z-40 rounded-2xl transition-[transform,opacity] duration-250 ease-out transform-gpu bg-gray-900/95 border border-white/15 shadow-2xl px-4 py-4 ${
          mobileMenuOpen
            ? 'translate-y-0 opacity-100'
            : '-translate-y-3 opacity-0 pointer-events-none'
        }`}
      >
        <nav aria-label="Mobile workspace links" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item, idx) => (
            <a
              key={item.path}
              href={`#${item.path}`}
              tabIndex={mobileMenuOpen ? 0 : -1}
              onClick={(e) => handleRouteLink(e, item.path)}
              className={`py-3 px-3 rounded-lg hover:bg-white/10 text-white text-sm no-underline transition-[transform,opacity,background-color] duration-250 ease-out min-h-[44px] flex items-center ${
                mobileMenuOpen ? 'translate-x-0 opacity-100' : '-translate-x-2 opacity-0'
              }`}
              style={{ transitionDelay: mobileMenuOpen ? `${idx * 30}ms` : '0ms' }}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="sm:hidden border-t border-gray-800 mt-3 pt-3 flex items-center">
          <button
            type="button"
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={() => {
              setMobileMenuOpen(false);
              setSearchOpen(true);
            }}
            className="w-full rounded-full liquid-glass px-4 h-11 inline-flex items-center justify-center gap-2 text-sm font-medium text-white cursor-pointer"
          >
            <Search size={18} aria-hidden="true" />
            <span>Search views & segments</span>
          </button>
        </div>
      </div>

      {/* Hero Content */}
      <main
        id="main-content"
        className="relative z-10 flex-1 flex flex-col justify-end px-4 sm:px-6 md:px-12 pb-6 sm:pb-10 md:pb-16 pt-6"
      >
        <div className="flex flex-col md:flex-row items-start md:items-end gap-6 md:gap-8 justify-between">
          {/* Left Side */}
          <div className="flex-1 max-w-4xl">
            <div
              className="flex flex-wrap items-center gap-3 sm:gap-6 mb-5 md:mb-8 text-xs sm:text-sm text-white animate-blur-fade-up"
              style={{ animationDelay: '180ms' }}
            >
              <span className="inline-flex items-center gap-2 font-medium tabular-nums">
                <Users size={16} className="fill-white sm:w-5 sm:h-5" aria-hidden="true" />
                {rawRows.length} customers
              </span>
              <span className="inline-flex items-center gap-2 tabular-nums text-gray-200">
                <Table size={16} aria-hidden="true" />
                {metadata.columnCount} features
              </span>
              <span className="inline-flex items-center gap-2 text-gray-200">
                <Network size={16} aria-hidden="true" />
                K-Means + Hierarchical
              </span>
              {metadata.isSample && (
                <span className="rounded-full liquid-glass px-3 py-0.5 text-xs font-medium text-amber-200">
                  Sample data
                </span>
              )}
            </div>

            <div key={slideIndex}>
              <h1
                className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-normal tracking-[-0.04em] leading-[1.02] text-white mb-4 md:mb-6 animate-blur-fade-up drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
                style={{ animationDelay: hasCycled ? '0ms' : '240ms' }}
              >
                {currentSlide.title}
              </h1>

              <p
                className="text-base sm:text-lg md:text-xl text-gray-300 mb-6 md:mb-12 max-w-2xl animate-blur-fade-up drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]"
                style={{ animationDelay: hasCycled ? '50ms' : '300ms' }}
              >
                {currentSlide.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <a
                href="#/workspace/overview"
                onPointerEnter={prefetchWorkspace}
                onFocus={prefetchWorkspace}
                onClick={(e) => handleRouteLink(e, '/workspace/overview')}
                className="rounded-full font-medium px-5 sm:px-8 py-2.5 sm:py-3 min-h-[44px] bg-white text-black hover:bg-gray-200 inline-flex items-center gap-2 transition-colors no-underline animate-blur-fade-up text-sm sm:text-base"
                style={{ animationDelay: '360ms' }}
              >
                <Play size={18} className="fill-black" aria-hidden="true" />
                <span>Explore the Data</span>
              </a>

              <a
                href={`#${METHODOLOGY_PATH}`}
                onClick={(e) => handleRouteLink(e, METHODOLOGY_PATH)}
                className="rounded-full font-medium px-5 sm:px-8 py-2.5 sm:py-3 min-h-[44px] liquid-glass text-white hover:bg-white/10 inline-flex items-center transition-colors no-underline animate-blur-fade-up text-sm sm:text-base"
                style={{ animationDelay: '420ms' }}
              >
                <span>View Methodology</span>
              </a>
            </div>
          </div>

          {/* Right Side: Slide Controls */}
          <div className="flex items-center gap-3 self-start md:self-end md:w-auto">
            <button
              type="button"
              onClick={handlePrev}
              className="rounded-full liquid-glass px-4 sm:px-6 py-2.5 sm:py-3 min-h-[44px] inline-flex items-center gap-1.5 text-sm font-medium text-white hover:bg-white/10 transition-colors cursor-pointer animate-blur-fade-up"
              style={{ animationDelay: '480ms' }}
              aria-label="Previous slide"
            >
              <ChevronLeft size={18} aria-hidden="true" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="rounded-full liquid-glass px-4 sm:px-6 py-2.5 sm:py-3 min-h-[44px] inline-flex items-center gap-1.5 text-sm font-medium text-white hover:bg-white/10 transition-colors cursor-pointer animate-blur-fade-up"
              style={{ animationDelay: '520ms' }}
              aria-label="Next slide"
            >
              <span>Next</span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </main>

      {/* Keyboard-Accessible Search Modal */}
      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="search-dialog-title"
          className="fixed inset-0 z-[70] bg-black/75 sm:backdrop-blur-sm flex items-start justify-center p-4 pt-14 sm:pt-20"
          onClick={closeSearch}
        >
          <div
            className="w-full max-w-xl rounded-2xl p-4 sm:p-6 shadow-2xl animate-modal-in max-h-[85dvh] flex flex-col"
            style={{
              backgroundColor: 'var(--bg-panel)',
              color: 'var(--ink)',
              border: '1px solid var(--border-strong)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2
                  id="search-dialog-title"
                  className="text-base font-bold m-0"
                  style={{ fontFamily: 'var(--font-display)', color: 'var(--ink)' }}
                >
                  Search Analytical Views & Segments
                </h2>
                <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Use ↑ / ↓ to select and Enter to open
                </p>
              </div>
              <button
                type="button"
                onClick={closeSearch}
                className="w-11 h-11 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink)',
                  border: '1px solid var(--border-strong)',
                }}
                aria-label="Close search"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="relative mb-4">
              <Search
                size={16}
                aria-hidden="true"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-secondary)' }}
              />
              <label htmlFor="landing-search-input" className="sr-only">
                Filter workspace views and segments
              </label>
              <input
                ref={searchInputRef}
                id="landing-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search Overview, Quality, Dendrogram, Cluster 0, IQR…"
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl text-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink)',
                  border: '1px solid var(--border-strong)',
                }}
              />
            </div>

            <ul
              role="listbox"
              aria-label="Matching views and segments"
              className="search-modal-scroll list-none m-0 p-0 max-h-72 overflow-y-auto flex flex-col gap-1.5 pr-1"
            >
              {searchableTargets.length === 0 ? (
                <li className="text-sm py-3 px-3" style={{ color: 'var(--text-secondary)' }}>
                  No workspace views or segments match "{searchQuery}".
                </li>
              ) : (
                searchableTargets.map((item, idx) => {
                  const isActive = idx === activeSearchIdx;
                  return (
                    <li key={item.id} role="option" aria-selected={isActive}>
                      <button
                        type="button"
                        onClick={() => openSearchTarget(item)}
                        onMouseEnter={() => setActiveSearchIdx(idx)}
                        className="w-full text-left rounded-lg px-3.5 py-2.5 transition-colors min-h-[44px] cursor-pointer"
                        style={{
                          backgroundColor: isActive ? 'var(--bg-surface)' : 'transparent',
                          color: 'var(--ink)',
                          border: isActive
                            ? '1px solid var(--border-strong)'
                            : '1px solid transparent',
                          borderLeft: isActive
                            ? '3px solid var(--accent-orange)'
                            : '3px solid transparent',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{item.title}</span>
                          <span
                            className="text-[11px] font-semibold uppercase tracking-wider"
                            style={{
                              fontFamily: 'var(--font-ui)',
                              color: 'var(--orange-text)',
                            }}
                          >
                            {item.category}
                          </span>
                        </div>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          {item.description}
                        </div>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

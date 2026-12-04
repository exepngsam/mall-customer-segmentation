import React from 'react';
import { useWorkspace } from '../../state/WorkspaceContext';
import { useRouter } from '../../router/HashRouter';

interface SampleBannerProps {
  compact?: boolean;
}

export const SampleBanner: React.FC<SampleBannerProps> = ({ compact = false }) => {
  const { metadata } = useWorkspace();
  const { navigate, isWorkspace } = useRouter();

  if (!metadata.isSample) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        backgroundColor: '#FFF6E8',
        borderBottom: '1px solid rgba(128, 83, 10, 0.28)',
        borderTop: compact ? '1px solid rgba(128, 83, 10, 0.28)' : undefined,
        color: 'var(--warning)',
        padding: compact ? 'var(--space-2) var(--space-4)' : 'var(--space-3) var(--space-6)',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--space-3)',
        fontFamily: 'var(--font-ui)',
        fontSize: 'var(--text-sm)',
      }}
    >
      <span>
        <strong>SAMPLE DATA – not real findings.</strong> Using seeded synthetic sample because{' '}
        <code>public/data/Mall_Customers.csv</code> is not present.
      </span>
      <a
        href="#/workspace/dataset"
        style={{
          color: 'var(--orange-text)',
          fontWeight: 700,
          minHeight: '44px',
          display: 'inline-flex',
          alignItems: 'center',
        }}
        onClick={(e) => {
          e.preventDefault();
          navigate('/workspace/dataset');
        }}
      >
        {isWorkspace ? 'Upload real CSV here' : 'Import real CSV in Workspace'}
      </a>
    </div>
  );
};

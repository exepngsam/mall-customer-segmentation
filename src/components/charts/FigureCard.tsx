import React from 'react';

interface FigureCardProps {
  figureNumber: string;
  title: string;
  subtitle?: string;
  interpretation: string;
  textAlternative: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

export const FigureCard: React.FC<FigureCardProps> = ({
  figureNumber,
  title,
  subtitle,
  interpretation,
  textAlternative,
  headerRight,
  children,
}) => {
  return (
    <figure className="figure-card">
      <div className="figure-header">
        <div>
          <span className="figure-num">{figureNumber}</span>
          <figcaption className="figure-title">{title}</figcaption>
          {subtitle && (
            <p style={{ margin: '2px 0 0', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
              {subtitle}
            </p>
          )}
        </div>
        {headerRight}
      </div>

      <div>{children}</div>

      <p className="figure-interpretation">
        <strong>Interpretation:</strong> {interpretation}
      </p>
      <p className="sr-only">Text alternative: {textAlternative}</p>
    </figure>
  );
};

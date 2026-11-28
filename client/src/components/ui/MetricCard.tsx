import React from 'react';

export interface MetricCardProps {
  /** Short metric label, e.g. "Modal price". */
  label: string;
  /** Primary value — pass formatted, already-verified text only. */
  value: React.ReactNode;
  /** Optional qualifier, e.g. unit or comparison delta. */
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  /** Semantic tone. Each tone also carries an icon/label in the caller. */
  tone?: 'brand' | 'gold' | 'sky' | 'neutral';
  className?: string;
}

const TONE_CLASS: Record<NonNullable<MetricCardProps['tone']>, string> = {
  brand: 'bg-brand-50 border-brand-200 text-brand-800',
  gold: 'bg-gold-soft/70 border-gold/40 text-forest',
  sky: 'bg-sky/15 border-sky/40 text-forest',
  neutral: 'bg-white border-glass-edge text-ink',
};

/** Compact KPI tile used across the dashboard, results and MSP views. */
export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  hint,
  icon,
  tone = 'neutral',
  className = '',
}) => (
  <div
    className={[
      'rounded-xl border p-4 min-h-[92px] flex flex-col justify-between gap-1',
      TONE_CLASS[tone],
      className,
    ]
      .filter(Boolean)
      .join(' ')}
  >
    <div className="flex items-center gap-2">
      {icon ? <span aria-hidden="true" className="shrink-0 opacity-80">{icon}</span> : null}
      <span className="text-sm font-bold uppercase tracking-wide opacity-80">{label}</span>
    </div>
    <div className="text-2xl font-extrabold tabular-nums leading-tight break-words">
      {value}
    </div>
    {hint ? <div className="text-sm font-medium opacity-80">{hint}</div> : null}
  </div>
);

MetricCard.displayName = 'MetricCard';

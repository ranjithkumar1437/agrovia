import React from 'react';
import { DataValue, MandiPriceRecord } from '@mandimitra/shared';
import { StatusBadge } from './StatusBadge.js';

const inr = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function formatRupees(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `₹${inr.format(value)}`;
}

function PriceLine({ label, data }: { label: string; data: DataValue }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="text-sm font-semibold text-ink-soft">{label}</span>
      <span className="text-lg font-extrabold tabular-nums text-forest break-words text-right">
        {data.value === null ? (
          <span className="text-ink-faint font-bold">Not available</span>
        ) : (
          `${formatRupees(data.value)}`
        )}
        <span className="ml-1 text-xs font-bold text-ink-faint">/quintal</span>
      </span>
    </div>
  );
}

export interface PriceCardProps {
  record: MandiPriceRecord;
  className?: string;
}

/**
 * Verified mandi price card: crop, location, market, min/modal/max,
 * arrival date and provenance status. Renders "—" for unavailable values —
 * never a guessed number.
 */
export const PriceCard: React.FC<PriceCardProps> = ({ record, className = '' }) => (
  <article
    className={['card card-hover p-5 flex flex-col gap-3', className]
      .filter(Boolean)
      .join(' ')}
    aria-label={`${record.commodity} at ${record.mandi}`}
  >
    <header className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="text-lg font-extrabold text-forest break-words">
          {record.commodity}
          {record.variety ? (
            <span className="ml-2 text-xs font-bold uppercase tracking-wide text-ink-faint">
              {record.variety}
            </span>
          ) : null}
        </h3>
        <p className="text-sm font-semibold text-ink-soft break-words">
          {record.mandi} · {record.district}, {record.state}
        </p>
      </div>
      <StatusBadge status={record.modalPrice.status} />
    </header>

    <div className="divide-y divide-glass-edge rounded-xl border border-glass-edge bg-brand-50/50 px-3.5 py-1">
      <PriceLine label="Minimum" data={record.minPrice} />
      <PriceLine label="Modal" data={record.modalPrice} />
      <PriceLine label="Maximum" data={record.maxPrice} />
    </div>

    <footer className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-ink-faint">
      <span>
        Arrival: {record.modalPrice.reportingDate ?? '—'}
      </span>
      <span className="break-words">{record.modalPrice.source}</span>
    </footer>
  </article>
);

PriceCard.displayName = 'PriceCard';

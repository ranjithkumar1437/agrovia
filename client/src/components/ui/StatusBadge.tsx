import React from 'react';
import { DataStatus } from '@mandimitra/shared';

const STATUS_CLASS: Record<DataStatus, string> = {
  LIVE: 'badge badge-live',
  CACHED: 'badge badge-cached',
  STALE: 'badge badge-stale',
  SAMPLE: 'badge badge-sample',
  UNAVAILABLE: 'badge badge-unavailable',
};

const STATUS_HELP: Record<DataStatus, string> = {
  LIVE: 'Fetched live from the source right now.',
  CACHED: 'Served from a local cache, fetched within the last 24 hours.',
  STALE: 'Older than the freshness window — verify locally before deciding.',
  SAMPLE: 'Sample demo data, not a live market rate.',
  UNAVAILABLE: 'No verified data available for this query.',
};

export interface StatusBadgeProps {
  status: DataStatus;
  /**
   * Visible text. Defaults to the raw status so screen readers and tests
   * receive the canonical label (colour is never the only signal — a glyph
   * and this text always accompany it).
   */
  label?: string;
  /** Overrides the default explanation in the title attribute. */
  title?: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  title,
  className = '',
}) => (
  <span
    className={[STATUS_CLASS[status], className].filter(Boolean).join(' ')}
    title={title ?? STATUS_HELP[status]}
    data-status={status}
  >
    {label ?? status}
  </span>
);

StatusBadge.displayName = 'StatusBadge';

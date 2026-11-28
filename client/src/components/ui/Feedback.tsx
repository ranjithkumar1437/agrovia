import React from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';

interface BaseStateProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

/** Neutral empty state — icon + heading + guidance + optional action. */
export const EmptyState: React.FC<BaseStateProps> = ({
  title,
  description,
  action,
  className = '',
}) => (
  <div
    className={[
      'card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center',
      className,
    ]
      .filter(Boolean)
      .join(' ')}
  >
    <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-600">
      <Inbox aria-hidden="true" className="h-7 w-7" />
    </span>
    <h3 className="text-lg font-extrabold text-forest">{title}</h3>
    {description ? <p className="max-w-md text-ink-soft">{description}</p> : null}
    {action}
  </div>
);

export interface LoadingStateProps {
  /** Announced to assistive tech while loading. */
  label: React.ReactNode;
  rows?: number;
  className?: string;
}

/** Skeleton list with a live status label (never a bare spinner). */
export const LoadingState: React.FC<LoadingStateProps> = ({
  label,
  rows = 3,
  className = '',
}) => (
  <div
    className={['flex flex-col gap-3', className].filter(Boolean).join(' ')}
    role="status"
    aria-live="polite"
  >
    <p className="flex items-center gap-2 text-sm font-bold text-brand-700">
      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
      {label}
    </p>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="skeleton h-16 w-full" aria-hidden="true" />
    ))}
  </div>
);

export interface ErrorStateProps {
  title: React.ReactNode;
  message?: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: React.ReactNode;
  className?: string;
}

/** Error panel: icon + heading + message (+ optional retry), announced. */
export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  message,
  onRetry,
  retryLabel = 'Try again',
  className = '',
}) => (
  <div
    role="alert"
    className={['sr-status sr-status-error flex-col gap-2', className]
      .filter(Boolean)
      .join(' ')}
  >
    <div className="flex items-start gap-2">
      <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
      <div>
        <p className="font-extrabold">{title}</p>
        {message ? <p className="font-medium">{message}</p> : null}
      </div>
    </div>
    {onRetry ? (
      <button type="button" className="btn btn-secondary btn-sm self-start" onClick={onRetry}>
        {retryLabel}
      </button>
    ) : null}
  </div>
);

EmptyState.displayName = 'EmptyState';
LoadingState.displayName = 'LoadingState';
ErrorState.displayName = 'ErrorState';

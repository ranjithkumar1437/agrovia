import React from 'react';

export interface VoiceVisualizerProps {
  /** True while the microphone is actively capturing speech. */
  active: boolean;
  /** Number of amplitude bars (default 24). */
  bars?: number;
  className?: string;
}

/**
 * Decorative voice waveform. Purely visual: state is announced by the
 * caller's live region (`role="status"`), never by this graphic alone.
 */
export const VoiceVisualizer: React.FC<VoiceVisualizerProps> = ({
  active,
  bars = 24,
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={['flex items-end justify-center gap-1 h-10', className]
      .filter(Boolean)
      .join(' ')}
  >
    {Array.from({ length: bars }, (_, i) => (
      <span
        key={i}
        className={[
          'w-1.5 rounded-full origin-bottom',
          active ? 'bg-brand-500' : 'bg-brand-200',
          active ? 'animate-wave' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{
          height: `${active ? 40 : 22}%`,
          animationDelay: `${(i % 8) * 90}ms`,
          animationDuration: active ? `${900 + (i % 5) * 120}ms` : undefined,
        }}
      />
    ))}
  </div>
);

VoiceVisualizer.displayName = 'VoiceVisualizer';

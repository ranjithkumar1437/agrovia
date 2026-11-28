import React from 'react';

export type GlassVariant = 'default' | 'tint' | 'solid' | 'dark';

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Frosted surface variant. */
  variant?: GlassVariant;
  /** Semantic wrapper element (default: div). */
  as?: 'div' | 'section' | 'article' | 'aside';
  /** Apply default padding (default: true). */
  padded?: boolean;
  /** Adds hover lift + focus-within ring for interactive panels. */
  interactive?: boolean;
}

const VARIANT_CLASS: Record<GlassVariant, string> = {
  default: 'glass',
  tint: 'glass-tint',
  solid: 'glass-solid',
  dark: 'glass-dark',
};

/**
 * Frosted glassmorphism panel — the core surface of the AGROVIA UI.
 * Backdrop blur is decorative only: contrast is carried by the panel fill.
 */
export const GlassCard: React.FC<GlassCardProps> = ({
  variant = 'default',
  as: Tag = 'div',
  padded = true,
  interactive = false,
  className = '',
  children,
  ...rest
}) => (
  <Tag
    className={[
      VARIANT_CLASS[variant],
      padded ? 'p-5 sm:p-6' : '',
      'rounded-2xl',
      interactive ? 'card-hover' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ')}
    {...rest}
  >
    {children}
  </Tag>
);

GlassCard.displayName = 'GlassCard';

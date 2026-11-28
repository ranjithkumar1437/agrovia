import React from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'gold' | 'dark' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface AppButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Full-width button (mobile forms and hero CTAs). */
  block?: boolean;
  /** Leading icon node. */
  icon?: React.ReactNode;
  className?: string;
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'btn btn-primary',
  secondary: 'btn btn-secondary',
  ghost: 'btn btn-ghost',
  gold: 'btn btn-gold',
  dark: 'btn btn-dark',
  danger: 'btn btn-danger',
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'btn-sm',
  md: '',
  lg: 'btn-lg',
};

function buildClass({ variant, size, block, className }: AppButtonProps): string {
  return [
    VARIANT_CLASS[variant ?? 'primary'],
    SIZE_CLASS[size ?? 'md'],
    block ? 'w-full' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
}

export const PrimaryButton: React.FC<AppButtonProps> = (props) => (
  <button type={props.type ?? 'button'} {...props} className={buildClass({ ...props, variant: 'primary' })}>
    {props.icon}
    {props.children}
  </button>
);

export const SecondaryButton: React.FC<AppButtonProps> = (props) => (
  <button
    type={props.type ?? 'button'}
    {...props}
    className={buildClass({ ...props, variant: 'secondary' })}
  >
    {props.icon}
    {props.children}
  </button>
);

/** Generic button used for ghost, gold, dark and danger variants. */
export const AppButton: React.FC<AppButtonProps> = (props) => (
  <button type={props.type ?? 'button'} {...props} className={buildClass(props)}>
    {props.icon}
    {props.children}
  </button>
);

PrimaryButton.displayName = 'PrimaryButton';
SecondaryButton.displayName = 'SecondaryButton';
AppButton.displayName = 'AppButton';

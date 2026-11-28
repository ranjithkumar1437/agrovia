import React from 'react';
import { Search } from 'lucide-react';

export interface FieldControlProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  required?: boolean;
}

export interface FormFieldProps {
  id: string;
  label: string;
  hint?: React.ReactNode;
  /** Error message. Rendered with icon + text + border, never colour alone. */
  error?: React.ReactNode;
  required?: boolean;
  children: (control: FieldControlProps) => React.ReactNode;
}

/** Labelled form field wrapper with hint + accessible error wiring. */
export const FormField: React.FC<FormFieldProps> = ({
  id,
  label,
  hint,
  error,
  required,
  children,
}) => {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
        {required ? (
          <span aria-hidden="true" className="ml-1 text-error">
            *
          </span>
        ) : null}
      </label>
      {children({
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : undefined,
        required,
      })}
      {hint ? (
        <span id={hintId} className="field-hint">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={errorId} role="alert" className="field-error">
          <span>{error}</span>
        </span>
      ) : null}
    </div>
  );
};

export interface CropSelectorProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  error?: React.ReactNode;
  hint?: React.ReactNode;
  required?: boolean;
  className?: string;
}

/**
 * Native select — deliberately native for low-end Android, screen readers
 * and Telugu/Hindi option text (no custom dropdown to break at 200% zoom).
 */
export const CropSelector: React.FC<CropSelectorProps> = ({
  id,
  label,
  value,
  onChange,
  options,
  placeholder = 'Select a crop',
  error,
  hint,
  required,
  className = '',
}) => (
  <div className={className}>
    <FormField id={id} label={label} error={error} hint={hint} required={required}>
      {(control) => (
        <select
          {...control}
          className="field-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">{placeholder}</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      )}
    </FormField>
  </div>
);

export interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
}

/** Search input with an icon affordance; label is always available to AT. */
export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  label,
  placeholder,
  className = '',
}) => (
  <form
    role="search"
    className={['relative flex items-center', className].filter(Boolean).join(' ')}
    onSubmit={(e) => e.preventDefault()}
  >
    <label htmlFor="app-search" className="sr-only">
      {label}
    </label>
    <Search
      aria-hidden="true"
      className="pointer-events-none absolute left-3 h-5 w-5 text-ink-faint"
    />
    <input
      id="app-search"
      type="search"
      className="field-input pl-10"
      value={value}
      placeholder={placeholder ?? label}
      onChange={(e) => onChange(e.target.value)}
    />
  </form>
);

FormField.displayName = 'FormField';
CropSelector.displayName = 'CropSelector';
SearchBar.displayName = 'SearchBar';

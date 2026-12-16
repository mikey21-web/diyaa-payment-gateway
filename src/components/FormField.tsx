import { AnimatePresence, motion } from 'motion/react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import type { ValidatedField } from '../types';
import { fieldErrorId, fieldHintId, fieldInputId } from '../utils/ids';
import { motionTokens } from '../utils/motion';

interface FormFieldProps {
  field: ValidatedField;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  onFocus?: () => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  autoComplete?: InputHTMLAttributes<HTMLInputElement>['autoComplete'];
  inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode'];
  autoFocus?: boolean;
  /** Leading icon inside the control. */
  icon?: ReactNode;
  /** Rendered before the input text (e.g. a currency symbol). */
  prefix?: ReactNode;
  /** Rendered after the input (e.g. the card-network badge). */
  trailing?: ReactNode;
}

/**
 * Accessible field shell: visible label, optional hint, error text and the
 * aria wiring (aria-invalid + aria-describedby) that links them together.
 */
export function FormField({
  field,
  label,
  value,
  onChange,
  onBlur,
  onFocus,
  error,
  hint,
  placeholder,
  autoComplete,
  inputMode,
  autoFocus,
  icon,
  prefix,
  trailing,
}: FormFieldProps) {
  const inputId = fieldInputId(field);
  const describedBy = [
    hint ? fieldHintId(field) : null,
    error ? fieldErrorId(field) : null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="field">
      <div className="field__header">
        <label htmlFor={inputId}>{label}</label>
        {hint && (
          <span className="field__hint" id={fieldHintId(field)}>
            {hint}
          </span>
        )}
      </div>

      <div className={`field__control${error ? ' field__control--error' : ''}`}>
        {icon && (
          <span className="field__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        {prefix && (
          <span className="field__prefix" aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          name={field}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          onFocus={onFocus}
          placeholder={placeholder}
          autoComplete={autoComplete}
          inputMode={inputMode}
          autoFocus={autoFocus}
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
        />
        {trailing}
      </div>

      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            className="field__error"
            id={fieldErrorId(field)}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: motionTokens.duration.fast, ease: motionTokens.easing.sharp }}
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

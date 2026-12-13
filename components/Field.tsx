import type { ReactNode } from "react";

/** Label + control + hint + error. Error carries data-testid="field-error-<name>". */
export function Field({ name, label, hint, error, children }: { name: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {children}
      {hint && !error && (
        <span className="field-hint" id={`${name}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <span className="field-error" id={`${name}-error`} role="alert" data-testid={`field-error-${name}`}>
          {error}
        </span>
      )}
    </div>
  );
}

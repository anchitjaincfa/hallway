import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

type ControlProps = { id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string };

/**
 * Label + control + hint + error. Wires id, aria-invalid and aria-describedby onto a single
 * control child automatically. Error carries data-testid="field-error-<name>".
 */
export function Field({ name, label, hint, error, children }: { name: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  const own = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
  const control = isValidElement(children)
    ? (() => {
        const child = children as ReactElement<ControlProps>;
        // Merge with what the child already says, so a control can also point at a group error.
        const describedBy = [child.props["aria-describedby"], own].filter(Boolean).join(" ") || undefined;
        return cloneElement(child, {
          id: name, // the label points at `name`, so the control always takes it
          "aria-invalid": error ? true : child.props["aria-invalid"],
          "aria-describedby": describedBy,
        });
      })()
    : children;
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {control}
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

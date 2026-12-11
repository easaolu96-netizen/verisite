import { Icon } from "./Icon";

/** Figma "Text field": label, input, optional hint, red error line under it. */
export function TextField({
  id,
  label,
  hint,
  error,
  labelAside,
  trailing,
  className = "",
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  /** Shown on the right of the label row, e.g. a "Forgot password?" link. */
  labelAside?: React.ReactNode;
  /** Shown inside the input on the right, e.g. a show-password button. */
  trailing?: React.ReactNode;
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-small font-semibold text-text-primary">
          {label}
        </label>
        {labelAside}
      </div>
      <div className="relative">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`h-12 w-full rounded-md border bg-bg-page px-3 text-body text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-1 disabled:opacity-60 ${
            error
              ? "border-status-fail ring-1 ring-status-fail"
              : "border-border-default focus:border-accent-default focus:ring-accent-default"
          } ${trailing ? "pr-12" : ""}`}
          {...input}
        />
        {trailing && <div className="absolute inset-y-0 right-0 flex items-center pr-1">{trailing}</div>}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="flex items-center gap-1 text-small text-status-fail">
          <Icon name="x" className="h-3.5 w-3.5" />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-small text-text-secondary">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

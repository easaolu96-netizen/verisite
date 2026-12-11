import { Button } from "./Button";
import { Icon } from "./Icon";
import { ErrorMessage } from "./ErrorMessage";

export interface UrlInputError {
  message: string;
  heading?: string;
  tone?: "error" | "warning";
  /** Red field outline. Only when the link itself is the problem, not when the site or server is. */
  fieldInvalid?: boolean;
}

/**
 * Figma "URL input": label, field with a globe icon and the "Scan free" button inside it,
 * and an Error message underneath. States: default / focus (via :focus-within) / error.
 * Purely visual: the parent form owns the value, submit and error text.
 */
export function UrlInput({
  id,
  label,
  error: problem,
  loading = false,
  buttonLabel,
  loadingLabel,
  inputProps,
  hideLabel = false,
}: {
  id: string;
  label: string;
  /** Keep the label for screen readers only, where the placeholder and heading already say what to type. */
  hideLabel?: boolean;
  error?: UrlInputError | null;
  loading?: boolean;
  buttonLabel: string;
  loadingLabel: string;
  inputProps: Omit<React.InputHTMLAttributes<HTMLInputElement>, "id" | "className"> & { ref?: React.Ref<HTMLInputElement> };
}) {
  const errorId = `${id}-error`;
  const error = problem?.fieldInvalid;
  return (
    <div className="w-full">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-small font-medium text-text-primary"}>
        {label}
      </label>
      <div
        className={`${hideLabel ? "" : "mt-2 "}flex items-center gap-2 rounded-md border bg-bg-page py-1 pl-3 pr-1 ${
          error
            ? "border-status-fail ring-1 ring-status-fail"
            : "border-border-default focus-within:border-accent-default focus-within:ring-1 focus-within:ring-accent-default"
        } ${loading ? "bg-bg-subtle" : ""}`}
      >
        <Icon name="globe" className={`h-5 w-5 ${error ? "text-status-fail" : "text-text-muted"}`} />
        <input
          id={id}
          type="text"
          {...inputProps}
          disabled={loading || inputProps.disabled}
          aria-invalid={!!error}
          aria-describedby={problem ? errorId : undefined}
          className="h-12 min-w-0 flex-1 bg-transparent text-body text-text-primary placeholder:text-text-muted focus:outline-none"
        />
        <Button type="submit" size="lg" loading={loading} className="px-4 sm:px-6">
          {loading ? loadingLabel : buttonLabel}
        </Button>
      </div>
      {problem && (
        <ErrorMessage id={errorId} tone={problem.tone} heading={problem.heading} className="mt-2">
          {problem.message}
        </ErrorMessage>
      )}
    </div>
  );
}

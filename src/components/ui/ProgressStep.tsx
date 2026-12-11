import { Icon } from "./Icon";

export type ProgressState = "done" | "active" | "pending";

/** One line in the scanning checklist. The spinner is the only animation in the product. */
export function ProgressStep({ state, children }: { state: ProgressState; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2">
      {state === "done" && <Icon name="check" className="h-5 w-5 text-status-pass" />}
      {state === "active" && <Icon name="spinner" className="h-5 w-5 text-text-primary" />}
      {state === "pending" && (
        <span className="flex h-5 w-5 shrink-0 items-center justify-center" aria-hidden>
          <span className="h-4 w-4 rounded-full border-2 border-border-default" />
        </span>
      )}
      <span
        className={`text-body ${
          state === "active" ? "font-semibold text-text-primary" : state === "done" ? "text-text-secondary" : "text-text-muted"
        }`}
      >
        {children}
      </span>
    </li>
  );
}

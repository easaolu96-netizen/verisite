import type { CheckStatus } from "@/lib/scanner/types";
import { StatusBadge } from "./StatusBadge";
import { Tag } from "./Tag";
import { Icon } from "./Icon";

const STRIPE: Record<CheckStatus, string> = {
  fail: "bg-status-fail",
  warn: "bg-status-warn",
  pass: "bg-status-pass",
  info: "bg-border-default",
};

/**
 * Figma "Check row": coloured stripe, status badge, title, one-line summary,
 * then whatever detail the caller passes (why it matters, evidence, fix steps).
 */
export function CheckRow({
  id,
  status,
  critical = false,
  title,
  summary,
  action,
  children,
}: {
  id?: string;
  status: CheckStatus;
  critical?: boolean;
  title: string;
  summary: string;
  /** Sits at the top right, e.g. the small WhatsApp button. Wraps under the badges on phones. */
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <li id={id} className="relative flex scroll-mt-24 overflow-hidden rounded-md border border-border-default bg-bg-page">
      <span className={`w-1 shrink-0 ${STRIPE[status]}`} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={status} />
          {critical && <Tag type="critical">Critical</Tag>}
          {action && <div className="no-print ml-auto">{action}</div>}
        </div>
        <h3 className="text-h3 font-semibold text-text-primary">{title}</h3>
        <p className="text-small text-text-secondary">{summary}</p>
        {children}
      </div>
    </li>
  );
}

/**
 * Figma "Check row", locked state (free view). Only the title reaches this component: the
 * summary and fix steps are removed on the server before the page renders.
 */
export function LockedRow({ id, title }: { id?: string; title: string }) {
  return (
    <li id={id} className="relative flex scroll-mt-24 overflow-hidden rounded-md border border-border-default bg-bg-page">
      <span className="w-1 shrink-0 bg-border-default" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 sm:p-5">
        <span className="inline-flex items-center gap-1 self-start rounded-sm bg-bg-subtle px-2 py-1 text-xs font-semibold text-text-secondary">
          <Icon name="lock" className="h-3 w-3" />
          Locked
        </span>
        <h3 className="select-none text-h3 font-semibold text-text-primary blur-[5px]" aria-hidden>
          {title}
        </h3>
      </div>
    </li>
  );
}

/** "How to fix" section inside a check row. Open by default; the toggle just folds it away. */
export function HowToFix({ children, open = true, label = "How to fix" }: { children: React.ReactNode; open?: boolean; label?: string }) {
  return (
    <details className="group mt-2" open={open}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-small font-semibold text-accent-default hover:text-accent-hover [&::-webkit-details-marker]:hidden">
        {label}
        <Icon name="chevron" className="h-3.5 w-3.5 group-open:rotate-180" />
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

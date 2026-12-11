import type { CheckStatus } from "@/lib/scanner/types";
import { Icon, type IconName } from "./Icon";

const STATUS: Record<CheckStatus, { label: string; icon: IconName; className: string }> = {
  pass: { label: "Pass", icon: "check", className: "bg-status-pass-bg text-status-pass" },
  warn: { label: "Warning", icon: "warn", className: "bg-status-warn-bg text-status-warn" },
  fail: { label: "Fail", icon: "x", className: "bg-status-fail-bg text-status-fail" },
  info: { label: "Info", icon: "info", className: "bg-bg-subtle text-text-secondary" },
};

/** Icon + word, so the result is never told by colour alone. */
export function StatusBadge({ status }: { status: CheckStatus }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-sm px-2 py-1 text-xs font-semibold ${s.className}`}>
      <Icon name={s.icon} className="h-3 w-3" />
      {s.label}
    </span>
  );
}

/** Just the glyph. Colour comes from the className (or the parent's text colour). */
export function StatusIcon({ status, className = "h-4 w-4" }: { status: CheckStatus; className?: string }) {
  return <Icon name={STATUS[status].icon} className={className} />;
}

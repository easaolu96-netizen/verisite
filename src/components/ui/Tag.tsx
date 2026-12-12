export type TagType = "critical" | "warning" | "info" | "built-with";

const TYPE: Record<TagType, string> = {
  critical: "bg-status-fail text-on-status text-xs font-semibold",
  warning: "bg-status-warn-bg text-status-warn text-xs font-semibold",
  info: "bg-bg-subtle text-text-secondary text-xs font-semibold",
  "built-with": "border border-border-default bg-bg-page text-small text-text-primary",
};

/** `as="div"` lets a tag wrap <dt>/<dd> inside a <dl>. */
export function Tag({
  type,
  children,
  className = "",
  as: Element = "span",
}: {
  type: TagType;
  children: React.ReactNode;
  className?: string;
  as?: "span" | "div";
}) {
  return <Element className={`inline-flex items-center gap-1 rounded-sm px-2 py-1 ${TYPE[type]} ${className}`}>{children}</Element>;
}

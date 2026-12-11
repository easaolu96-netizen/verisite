import { Icon } from "./Icon";

const TONE = {
  error: { box: "bg-status-fail-bg text-status-fail", icon: "x" as const },
  warning: { box: "bg-status-warn-bg text-status-warn", icon: "warn" as const },
};

/**
 * Figma "Error message": tinted box, icon, optional heading, then the explanation.
 * "warning" is for things that aren't the person's fault and will pass (a rate limit).
 */
export function ErrorMessage({
  id,
  tone = "error",
  heading,
  children,
  className = "",
}: {
  id?: string;
  tone?: keyof typeof TONE;
  heading?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const t = TONE[tone];
  return (
    <div id={id} role="alert" className={`flex items-start gap-3 rounded-md px-4 py-3 ${t.box} ${className}`}>
      <Icon name={t.icon} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 text-small">
        {heading && <p className="font-semibold">{heading}</p>}
        <div className={heading ? "mt-1" : ""}>{children}</div>
      </div>
    </div>
  );
}

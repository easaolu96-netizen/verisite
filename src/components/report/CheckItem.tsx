import type { CheckResult } from "@/lib/scanner/types";
import { CopyButton } from "@/components/CopyButton";
import { StatusIcon } from "@/components/ui/StatusBadge";
import { CheckRow, HowToFix } from "@/components/ui/CheckRow";
import { WhatsAppButton } from "@/components/ui/WhatsAppButton";

/** Fix steps can carry code (a header block, a file to create) after the first line. */
function FixStep({ text }: { text: string }) {
  const newline = text.indexOf("\n");
  if (newline === -1) return <>{text}</>;
  const code = text.slice(newline + 1);
  return (
    <>
      {text.slice(0, newline)}
      <div className="mt-2 overflow-hidden rounded-sm border border-border-default bg-bg-subtle">
        <div className="flex justify-end border-b border-border-default px-2 py-1">
          <CopyButton text={code} />
        </div>
        <pre className="overflow-x-auto p-3 font-mono text-mono text-text-primary">{code}</pre>
      </div>
    </>
  );
}

export function FixSteps({ steps, tone = "default" }: { steps: string[]; tone?: "default" | "critical" }) {
  return (
    <ol className="space-y-2">
      {steps.map((step, i) => (
        <li key={i} className="flex gap-2 text-small text-text-primary">
          <span
            className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-bg-page ${
              tone === "critical" ? "bg-status-fail" : "bg-text-primary"
            }`}
          >
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <FixStep text={step} />
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Highlighted box that fixes several checks with one change (e.g. all missing headers in one file). */
export function CombinedFix({ title, intro, steps }: { title: string; intro: string; steps: string[] }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border-2 border-text-primary bg-bg-page p-4 sm:p-5">
      <p className="text-h3 font-semibold text-text-primary">{title}</p>
      <p className="text-small text-text-secondary">{intro}</p>
      <div className="mt-2">
        <FixSteps steps={steps} />
      </div>
    </div>
  );
}

/**
 * Full card for a failed, warning or info check.
 * `fixCoveredAbove` folds the steps away when something above (a combined fix, or the
 * critical alert) already shows them; `coveredNote` says where.
 */
export function CheckItem({
  check,
  fixCoveredAbove = false,
  coveredNote = "Covered by the combined fix above.",
  whatsappHref,
  fixPrompt,
}: {
  check: CheckResult;
  fixCoveredAbove?: boolean;
  coveredNote?: string;
  /** "Fix this for me" link for this check. */
  whatsappHref?: string;
  /** Unlocked view only: text for the "Copy fix prompt" button. */
  fixPrompt?: string;
}) {
  const critical = check.status === "fail" && check.severity === "critical";
  return (
    <CheckRow
      id={check.id}
      status={check.status}
      critical={critical}
      title={check.title}
      summary={check.summary}
      action={whatsappHref && <WhatsAppButton href={whatsappHref} placement="check" />}
    >
      {check.why && (
        <p className="text-small text-text-secondary">
          <span className="font-semibold text-text-primary">Why it matters: </span>
          {check.why}
        </p>
      )}

      {check.evidence && check.evidence.length > 0 && (
        <div className="rounded-sm bg-bg-subtle px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">What we saw</p>
          <ul className="mt-1 space-y-1">
            {check.evidence.map((e, i) => (
              <li key={i} className="break-all font-mono text-mono text-text-primary">
                {e}
              </li>
            ))}
          </ul>
        </div>
      )}

      {check.fix.length > 0 && (
        <HowToFix open={!fixCoveredAbove} label={fixCoveredAbove ? `${coveredNote} Show steps for this one only` : "How to fix"}>
          <FixSteps steps={check.fix} />
        </HowToFix>
      )}

      {fixPrompt && (
        <div className="mt-1 flex flex-wrap items-center gap-2 border-t border-border-default pt-3">
          <CopyButton text={fixPrompt} label="Copy fix prompt" />
          <span className="text-xs text-text-secondary">Paste it into Lovable, Bolt or Cursor.</span>
        </div>
      )}
    </CheckRow>
  );
}

/** One compact line for a passed check. Passed checks don't need a full card. */
export function PassedRow({ check }: { check: CheckResult }) {
  return (
    <li id={check.id} className="flex scroll-mt-24 gap-2 py-3">
      <StatusIcon status="pass" className="mt-0.5 h-4 w-4 text-status-pass" />
      <div className="min-w-0">
        <p className="text-small font-semibold text-text-primary">{check.title}</p>
        <p className="break-words text-small text-text-secondary">{check.summary}</p>
      </div>
    </li>
  );
}

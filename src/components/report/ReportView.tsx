import { sortBySeriousness } from "@/lib/scanner/scoring";
import type { CheckCategory, CheckResult, ScanReport } from "@/lib/scanner/types";
import { ScoreCard } from "@/components/ui/ScoreCard";
import { headerLineFor } from "@/lib/scanner/checks/security";
import { headerFixSteps } from "@/lib/scanner/tips";
import { CheckItem, CombinedFix, FixSteps, PassedRow } from "./CheckItem";
import { StatusIcon } from "@/components/ui/StatusBadge";
import { Icon } from "@/components/ui/Icon";
import { CriticalAlert } from "@/components/ui/CriticalAlert";
import { ShareButton } from "./ShareButton";
import { PrintButton } from "./PrintButton";
import { LockedRow } from "@/components/ui/CheckRow";
import { FixBanner } from "@/components/ui/FixBanner";
import { UnlockBox } from "@/components/ui/UnlockBox";
import type { ReportAccess } from "@/lib/report-access";
import { whatsappFixUrl } from "@/lib/whatsapp";
import { buildFixPrompt } from "@/lib/fix-prompt";
import { REPORT_PRICE_KOBO, formatNaira } from "@/lib/plans";
import { withPaystackFee } from "@/lib/paystack/fees";
import { earnsBadge } from "@/lib/badge";
import { SITE_URL } from "@/lib/site";
import { BadgeEmbed } from "./BadgeEmbed";
import { WhatsAppClickTracker } from "./WhatsAppClickTracker";

const GROUPS: { category: CheckCategory; title: string }[] = [
  { category: "secrets", title: "Exposed secrets" },
  { category: "security", title: "Security" },
  { category: "seo", title: "SEO" },
];

const isProblem = (c: CheckResult) => c.status === "fail" || c.status === "warn";
// Info checks and the "anon key is fine" pass carry an explanation worth reading, so they get a full card.
const needsCard = (c: CheckResult) => c.status !== "pass" || c.severity === "info";

function counts(checks: CheckResult[]) {
  return {
    fail: checks.filter((c) => c.status === "fail").length,
    warn: checks.filter((c) => c.status === "warn").length,
    pass: checks.filter((c) => c.status === "pass").length,
  };
}

function countNote(checks: CheckResult[]): string {
  const n = counts(checks);
  const parts: string[] = [];
  if (n.fail) parts.push(`${n.fail} failed`);
  if (n.warn) parts.push(`${n.warn} warning${n.warn === 1 ? "" : "s"}`);
  if (!parts.length) parts.push("all passed");
  return parts.join(", ");
}

export function ReportView({
  report,
  createdAt,
  banner,
  checkout,
  access,
  reportUrl,
  scanId,
  deletesAt,
  showHeader = true,
}: {
  /** When the cleanup deletes this report, and whether it's on the longer (paid/Pro) clock. Left out when unknown, and for the sample report. */
  deletesAt?: { at: string; kept: boolean };
  report: ScanReport;
  createdAt: string;
  banner?: React.ReactNode;
  /** Payment form for the unlock box. Left out where buying isn't possible (sample, Paystack not set up). */
  checkout?: React.ReactNode;
  /** From reportForViewer(): locked checks have already had their details removed. */
  access: ReportAccess;
  /** Absolute link to this report, used in the WhatsApp message. */
  reportUrl: string;
  /** The stored scan's id. Left out for the sample report, which has no badge and isn't a real scan. */
  scanId?: string;
  /** Hides the hostname/scan date/platform/Open site line. Off for the sample report (demo content). */
  showHeader?: boolean;
}) {
  const { unlocked, lockedIds } = access;
  const fixHref = (checkTitle?: string) => whatsappFixUrl({ siteUrl: report.finalUrl, reportUrl, checkTitle });
  const reportPrice = formatNaira(REPORT_PRICE_KOBO / 100);
  const reportFee = formatNaira((withPaystackFee(REPORT_PRICE_KOBO, "NGN") - REPORT_PRICE_KOBO) / 100);
  const hostname = new URL(report.finalUrl).hostname;
  // Only name the platform when we actually recognised it.
  const platformName = report.platform.builder ?? (report.platform.label !== "Unknown" ? report.platform.label : null);
  const all = counts(report.checks);
  const problems = sortBySeriousness(report.checks).filter(isProblem);
  const topProblems = problems.slice(0, 3);
  const scannedAt = new Date(createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
  const deletedAt = deletesAt
    ? new Date(deletesAt.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })
    : null;

  // Several missing headers are fixed by one file, so offer a single combined fix
  // instead of repeating the same "where to put headers" steps in every card.
  const headerLines = report.checks
    .filter(isProblem)
    .map((c) => ({ id: c.id, line: headerLineFor(c.id, report.platform) }))
    .filter((h): h is { id: string; line: string } => h.line !== null);
  // Unlocked only: in a free view some of these checks are locked, and the combined fix would give their steps away.
  const headerFix =
    unlocked && headerLines.length >= 2
      ? {
          ids: new Set(headerLines.map((h) => h.id)),
          steps: headerFixSteps(report.platform, headerLines.map((h) => h.line)),
        }
      : null;

  const seoChecks = report.checks.filter((c) => c.category === "seo");
  const securityChecks = report.checks.filter((c) => c.category !== "seo");

  // A critical secret gets the red box at the top with its fix steps, so its card below folds them away.
  // Only secrets: a critical SEO problem (blank page) is serious but not an emergency.
  const criticals = report.checks.filter((c) => c.category === "secrets" && c.status === "fail" && c.severity === "critical");
  const criticalIds = new Set(criticals.map((c) => c.id));

  return (
    <div className="mx-auto flex max-w-[880px] flex-col gap-6 px-4 pb-16 pt-6 lg:pt-12">
      {banner}

      {criticals.map((c) => (
        <CriticalAlert
          key={c.id}
          heading={c.title}
          steps={c.fix.length > 0 ? <FixSteps steps={c.fix} tone="critical" /> : undefined}
        >
          <p>{c.summary}</p>
          {c.why && <p className="mt-2">{c.why}</p>}
        </CriticalAlert>
      ))}

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        {showHeader ? (
          <div className="min-w-0">
            <h1 className="break-words text-display font-semibold text-text-primary lg:text-display-lg">{hostname}</h1>
            <p className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-small text-text-secondary">
              <span>Scanned {scannedAt} UTC</span>
              {platformName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{platformName}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <a href={report.finalUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline hover:text-text-primary">
                Open site
              </a>
            </p>
            {deletedAt && (
              <p className="mt-1 text-small text-text-muted">
                {deletesAt?.kept ? "Kept until" : "Deleted"} {deletedAt} UTC
              </p>
            )}
          </div>
        ) : (
          <div />
        )}
        <div className="flex shrink-0 flex-wrap gap-2">
          <ShareButton />
          {unlocked && <PrintButton />}
        </div>
      </div>

      {all.fail + all.warn > 0 && <FixBanner href={fixHref()} />}


      {/* Scores */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ScoreCard label="SEO" score={report.seoScore} grade={report.seoGrade} note={countNote(seoChecks)} />
        <ScoreCard label="Security" score={report.securityScore} grade={report.securityGrade} note={countNote(securityChecks)} />
      </div>


      {/* Fix first */}
      {topProblems.length > 0 ? (
        <section className="pt-4">
          <h2 className="text-h2 font-semibold text-text-primary lg:text-h1">Fix these first</h2>
          {unlocked && (
            <p className="mt-1 text-small text-text-secondary">Each problem has a fix prompt: copy it into Lovable, Bolt or Cursor.</p>
          )}
          <ol className="mt-3 divide-y divide-border-default overflow-hidden rounded-md border border-border-default">
            {topProblems.map((c, i) => (
              <li key={c.id}>
                <a href={`#${c.id}`} className="flex items-start gap-3 p-4 hover:bg-bg-subtle">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-on-status ${c.status === "fail" ? "bg-status-fail" : "bg-status-warn"}`}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 text-body font-semibold text-text-primary">{c.title}</span>
                  <Icon name="chevron" className="mt-1 h-4 w-4 text-text-secondary" />
                </a>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <p className="flex items-center gap-2 rounded-md bg-status-pass-bg px-4 py-3 text-body font-semibold text-status-pass">
          <StatusIcon status="pass" /> No problems found. Every check passed.
        </p>
      )}

      {!unlocked && lockedIds.size > 0 && (
        <UnlockBox lockedCount={lockedIds.size} price={reportPrice} fee={reportFee} builder={report.platform.builder} checkout={checkout} />
      )}

      {/* Jump links: long reports are hard to move around on a phone */}
      <nav className="no-print sticky top-0 z-10 -mx-4 mt-4 border-b border-border-default bg-bg-page/95 px-4 py-2 backdrop-blur-sm" aria-label="Report sections">
        <ul className="flex gap-1 overflow-x-auto">
          {GROUPS.map(({ category, title }) => {
            const n = counts(report.checks.filter((c) => c.category === category));
            const bad = n.fail + n.warn;
            return (
              <li key={category}>
                <a href={`#section-${category}`} className="inline-flex items-center gap-2 whitespace-nowrap rounded-sm p-2 text-small font-semibold text-text-primary hover:bg-bg-subtle">
                  {title}
                  <span className={`rounded-sm px-1.5 ${bad ? (n.fail ? "bg-status-fail-bg text-status-fail" : "bg-status-warn-bg text-status-warn") : "bg-status-pass-bg text-status-pass"}`}>
                    {bad || "OK"}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {GROUPS.map(({ category, title }) => {
        const checks = sortBySeriousness(report.checks.filter((c) => c.category === category));
        if (checks.length === 0) return null;
        const cards = checks.filter(needsCard);
        const passed = checks.filter((c) => !needsCard(c));
        return (
          <section key={category} id={`section-${category}`} className="flex scroll-mt-16 flex-col gap-3 pt-2">
            <h2 className="text-h2 font-semibold text-text-primary lg:text-h1">{title}</h2>

            {category === "security" && headerFix && (
              <CombinedFix
                title={`Fix all ${headerFix.ids.size} header problems in one go`}
                intro="One change fixes all of them."
                steps={headerFix.steps}
              />
            )}

            {cards.length > 0 && (
              <ul className="space-y-3">
                {cards.map((check) => {
                  if (lockedIds.has(check.id)) return <LockedRow key={check.id} id={check.id} title={check.title} />;
                  // One WhatsApp button at the top is enough; repeating it on every card was noise.
                  const extras = {
                    fixPrompt: unlocked && isProblem(check) && check.fix.length > 0 ? buildFixPrompt(check, report) : undefined,
                  };
                  return criticalIds.has(check.id) ? (
                    <CheckItem key={check.id} check={check} fixCoveredAbove coveredNote="Steps are in the red box at the top." {...extras} />
                  ) : (
                    <CheckItem key={check.id} check={check} fixCoveredAbove={!!headerFix?.ids.has(check.id)} {...extras} />
                  );
                })}
              </ul>
            )}

            {passed.length > 0 && (
              <details className="group rounded-md border border-border-default" open={cards.length === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-small font-semibold text-text-primary hover:bg-bg-subtle [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex items-center gap-2">
                    <StatusIcon status="pass" className="h-4 w-4 text-status-pass" />
                    {passed.length} passed check{passed.length === 1 ? "" : "s"}
                  </span>
                  <Icon name="chevron" className="h-4 w-4 text-text-secondary group-open:rotate-180" />
                </summary>
                <ul className="divide-y divide-border-default border-t border-border-default px-4">
                  {passed.map((check) => (
                    <PassedRow key={check.id} check={check} />
                  ))}
                </ul>
              </details>
            )}
          </section>
        );
      })}
      {scanId && earnsBadge(report.seoGrade, report.securityGrade) && (
        <BadgeEmbed badgeUrl={`${SITE_URL}/badge/${scanId}.svg`} reportUrl={reportUrl} />
      )}

      {/* Counts "Fix this for me" clicks for the admin stats. */}
      <WhatsAppClickTracker scanId={scanId ?? null} />
    </div>
  );
}

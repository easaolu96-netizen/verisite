import type { Metadata } from "next";
import { pageMeta } from "@/lib/page-meta";
import { CONTACT_EMAIL } from "@/lib/site";
import { scannerUserAgent } from "@/lib/scanner/safe-fetch";
import { MAX_JS_FILES } from "@/lib/scanner/run-scan";
import { FREE_SCANS_PER_MONTH, PRO_SCANS_PER_HOUR } from "@/lib/scan-limits";
import { FREE_REPORT_HOURS, KEPT_REPORT_DAYS } from "@/lib/retention";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = pageMeta({
  title: "About",
  description: "What the Verisite scanner reads, what it never does, and how site owners can ask for their site not to be scanned.",
  path: "/about",
});

// Built from the scanner's own constants where it matters, so this page changes when the scanner does.
const READS = ["Your page's HTML", "Response headers", "robots.txt and sitemap", `Up to ${MAX_JS_FILES} JavaScript files`, "Whether .env, .git and source maps are public"];
const NEVER = ["Log in or fill forms", "Touch your database", "Send attacks", "Store a full key (first 6 and last 4 characters only)"];

export default function AboutPage() {
  const facts: [string, React.ReactNode][] = [
    ["Limits", `${FREE_SCANS_PER_MONTH} free scan a month with a free account, ${PRO_SCANS_PER_HOUR} an hour on Pro.`],
    ["Reports", `Private link, never indexed. Free: kept ${FREE_REPORT_HOURS} hours. Paid and Pro: ${KEPT_REPORT_DAYS} days.`],
    ["Accounts", "We keep your email, last login and last IP to stop abuse."],
    [
      "Opt out",
      <>
        Email{" "}
        <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Verisite opt-out")}`} className="text-accent-default underline hover:text-accent-hover">
          {CONTACT_EMAIL}
        </a>{" "}
        with your domain and we stop scanning it.
      </>,
    ],
  ];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-12 px-4 pb-20 pt-10 lg:pt-16">
      <div>
        <h1 className="text-display font-semibold text-text-primary lg:text-display-lg">How it works</h1>
        <p className="mt-2 text-body text-text-secondary">We read your live site like Google or a bot would. Only public files.</p>
      </div>

      <div className="grid gap-px overflow-hidden rounded-lg border border-border-default bg-border-default sm:grid-cols-2">
        <List title="We read" icon="check" tone="text-status-pass" items={READS} />
        <List title="We never" icon="x" tone="text-status-fail" items={NEVER} />
      </div>

      <dl className="divide-y divide-border-default border-y border-border-default">
        {facts.map(([term, detail]) => (
          <div key={term} className="grid gap-1 py-4 sm:grid-cols-[140px_1fr] sm:gap-6">
            <dt className="text-small font-semibold text-text-primary">{term}</dt>
            <dd className="text-small text-text-secondary">{detail}</dd>
          </div>
        ))}
      </dl>

      {/* For site owners who see us in their logs. */}
      <p className="text-small text-text-muted">
        Our scanner identifies itself as <code className="break-all font-mono text-mono">{scannerUserAgent()}</code>
      </p>
    </div>
  );
}

function List({ title, icon, tone, items }: { title: string; icon: "check" | "x"; tone: string; items: string[] }) {
  return (
    <div className="bg-bg-page p-6">
      <p className="font-mono text-mono uppercase tracking-wider text-text-muted">{title}</p>
      <ul className="mt-4 flex flex-col gap-3">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-body text-text-primary">
            <Icon name={icon} className={`mt-1 h-4 w-4 ${tone}`} />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

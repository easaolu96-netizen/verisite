import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/page-meta";
import { ScanForm } from "@/components/ScanForm";
import { ScoreCard } from "@/components/ui/ScoreCard";
import { StatusIcon } from "@/components/ui/StatusBadge";
import { Icon } from "@/components/ui/Icon";
import { getSampleReport } from "@/lib/sample-report";
import { sortBySeriousness } from "@/lib/scanner/scoring";

// Short labels on purpose: the full detail of each check lives in the report itself.
const CHECKS: { title: string; items: string[] }[] = [
  { title: "SEO", items: ["Content Google can read", "Title and description", "Link previews", "Sitemap and robots.txt", "Image alt text"] },
  { title: "Security", items: ["Leaked API keys", "Supabase secret key", "Exposed .env and .git", "HTTPS", "Security headers"] },
];

const NEVER = ["Never logs in or fills forms", "Never touches your database", "Never stores a full key"];

export const metadata: Metadata = pageMeta({
  description:
    "Paste a link to your Lovable, Bolt, Replit, Base44 or v0 app. See what Google and attackers can see, in plain English, with steps to fix each problem.",
  path: "/",
});

export default async function HomePage() {
  const sample = await getSampleReport();
  const sampleProblems = sortBySeriousness(sample.checks)
    .filter((c) => c.status === "fail")
    .slice(0, 3);

  return (
    <>
      <section id="scan" className="scroll-mt-4">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-10 px-4 pb-12 pt-10 lg:grid-cols-[1fr_420px] lg:items-center lg:gap-16 lg:pb-20 lg:pt-20">
          <div className="flex min-w-0 flex-col gap-6">
            <h1 className="text-display font-semibold text-text-primary sm:text-display-lg lg:text-hero">
              See what Google and hackers see.
            </h1>
            <p className="max-w-md text-body text-text-secondary">
              Paste your app link. Get an SEO and security score with fixes in 15 seconds.
            </p>
            <ScanForm />
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-small text-text-muted">
              <span>Free account</span>
              <span aria-hidden="true">·</span>
              <span>1 scan a month</span>
              <span aria-hidden="true">·</span>
              <span>Lovable, Bolt, Replit, v0</span>
            </p>
          </div>

          {/* A real scan of the demo app, so the preview always matches what the scanner says. */}
          <Link
            href="/sample-report"
            className="group flex min-w-0 flex-col gap-3 rounded-lg border border-border-default bg-bg-page p-4 shadow-card transition-colors hover:border-text-muted"
          >
            <p className="truncate text-small font-semibold text-text-primary">{new URL(sample.finalUrl).hostname}</p>
            <div className="grid grid-cols-2 gap-2">
              <ScoreCard label="SEO" score={sample.seoScore} grade={sample.seoGrade} size="sm" />
              <ScoreCard label="Security" score={sample.securityScore} grade={sample.securityGrade} size="sm" />
            </div>
            <ul className="flex flex-col gap-2">
              {sampleProblems.map((c) => (
                <li key={c.id} className="flex items-start gap-2 text-small text-text-primary">
                  <StatusIcon status="fail" className="mt-0.5 h-4 w-4 shrink-0 text-status-fail" />
                  {c.title}
                </li>
              ))}
            </ul>
            <span className="inline-flex items-center gap-1 text-small font-semibold text-accent-default group-hover:underline">
              See a sample report
              <Icon name="arrow" className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-12 lg:pb-20">
        <h2 className="text-h1 font-semibold text-text-primary">What we check</h2>
        <div className="mt-6 grid overflow-hidden rounded-lg border border-border-default md:grid-cols-2">
          {CHECKS.map((group, i) => (
            <div key={group.title} className={`p-6 ${i > 0 ? "border-t border-border-default md:border-l md:border-t-0" : ""}`}>
              <p className="font-mono text-mono uppercase tracking-wider text-text-muted">{group.title}</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <li key={item} className="rounded-sm bg-bg-subtle px-3 py-1.5 text-small text-text-primary">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* One dark band, used once, so the safety promise stands apart from the rest of the page. */}
      <section className="bg-text-primary text-bg-page">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-12 md:flex-row md:items-center md:justify-between lg:py-16">
          <div>
            <h2 className="text-h1 font-semibold">Read-only. Always.</h2>
            <p className="mt-2 text-small opacity-70">
              We see only what any visitor can.{" "}
              <Link href="/about" className="underline hover:opacity-100">
                How it works
              </Link>
            </p>
          </div>
          <ul className="flex flex-col gap-3 md:items-end">
            {NEVER.map((item) => (
              <li key={item} className="flex items-center gap-2 text-body">
                <Icon name="check" className="h-4 w-4 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

import type { Billing, MonitorSummary, Plan, ScanSummary } from "@/lib/dashboard";
import { ADMIN_MONITOR_LIMIT, MONITOR_LIMITS } from "@/lib/plans";
import { stopWatching } from "./actions";
import { WatchButton } from "./WatchButton";
import Link from "next/link";
import { ButtonLink, Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ScanHistoryRow } from "@/components/ui/ScanHistoryRow";
import { Tag } from "@/components/ui/Tag";
import { Icon } from "@/components/ui/Icon";
import { logOut } from "../login/actions";
import { RescanButton } from "./RescanButton";

import { FREE_SCANS_PER_MONTH } from "@/lib/scan-limits";

const PLAN_LABEL: Record<Plan, string> = { free: "Free plan", pro: "Pro plan" };

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function hostOf(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export function DashboardView({
  email,
  billing,
  pro,
  scans,
  monitors,
  notice,
  admin = false,
}: {
  /** The owner: everything free, no limits, and a link to /admin. */
  admin?: boolean;
  email: string;
  billing: Billing;
  /** Pro's days and daily scans, as the owner set them in /admin. */
  pro: { days: number; scansPerDay: number };
  scans: ScanSummary[];
  monitors: MonitorSummary[];
  notice?: React.ReactNode;
}) {
  const { plan } = billing;
  const monitorLimit = admin ? ADMIN_MONITOR_LIMIT : MONITOR_LIMITS[plan];
  const watched = new Set(monitors.map((m) => hostOf(m.url)));
  const canWatchMore = monitors.length < monitorLimit;
  return (
    <>
      {notice}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-display font-semibold text-text-primary">Your scans</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-small text-text-secondary">
            <span className="break-all">{email}</span>
            <Tag type="info">{admin ? "Owner" : PLAN_LABEL[plan]}</Tag>
            {!admin && billing.proUntil && <span>Until {DATE.format(new Date(billing.proUntil))}</span>}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {admin && <ButtonLink href="/admin" variant="secondary">Admin</ButtonLink>}
          {!admin && (
            // Pro doesn't renew by itself. Paying again adds its days to whatever is left.
            <ButtonLink href="/pricing" variant="secondary">
              {plan === "pro" ? `Add ${pro.days} day${pro.days === 1 ? "" : "s"}` : "Go Pro"}
            </ButtonLink>
          )}
          <form action={logOut}>
            <Button type="submit" variant="ghost">
              Log out
            </Button>
          </form>
          <ButtonLink href="/#scan">New scan</ButtonLink>
        </div>
      </div>

      <WatchedSites monitors={monitors} limit={monitorLimit} />

      {scans.length === 0 ? (
        <EmptyState heading="No scans yet" action={<ButtonLink href="/#scan">Scan your app</ButtonLink>}>
          Your scans will show up here.
        </EmptyState>
      ) : (
        <section className="flex flex-col gap-3">

          <ul className="divide-y divide-border-default overflow-hidden rounded-md border border-border-default">
            {scans.map((s) => {
              const host = hostOf(s.finalUrl || s.url);
              return (
                <ScanHistoryRow
                  key={s.id}
                  href={`/report/${s.id}`}
                  host={host}
                  meta={[DATE.format(new Date(s.createdAt)), s.platform].filter(Boolean).join(" · ")}
                  seoScore={s.seoScore}
                  securityScore={s.securityScore}
                  action={
                    <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                      {canWatchMore && !watched.has(host) && <WatchButton scanId={s.id} host={host} />}
                      <RescanButton url={s.url} host={host} />
                    </div>
                  }
                />
              );
            })}
          </ul>
        </section>
      )}

      <p className="text-small text-text-muted">
        {admin ? "No scan limit." : plan === "pro" ? `${pro.scansPerDay} scans a day.` : `${FREE_SCANS_PER_MONTH} free scan a month.`}
      </p>
    </>
  );
}

function WatchedSites({ monitors, limit }: { monitors: MonitorSummary[]; limit: number }) {
  if (limit === 0) {
    return (
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-border-default bg-bg-subtle px-4 py-3 text-small text-text-secondary">
        <Icon name="info" className="h-4 w-4 shrink-0 text-text-primary" />
        Get weekly rescans and email alerts.
        <Link href="/pricing" className="font-semibold text-accent-default hover:text-accent-hover">
          Go Pro
        </Link>
      </p>
    );
  }
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-h2 font-semibold text-text-primary">Watched weekly</h2>
        <span className="text-small text-text-muted">
          {monitors.length} of {limit}
        </span>
      </div>
      {monitors.length === 0 ? (
        <p className="rounded-md border border-dashed border-border-default px-4 py-3 text-small text-text-secondary">
          Press &quot;Watch weekly&quot; on a scan below.
        </p>
      ) : (
        <ul className="divide-y divide-border-default overflow-hidden rounded-md border border-border-default">
          {monitors.map((m) => {
            const host = hostOf(m.url);
            return (
              <li key={m.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1">
                  {m.lastScanId ? (
                    <Link href={`/report/${m.lastScanId}`} className="truncate text-body font-semibold text-text-primary hover:text-accent-default">
                      {host}
                    </Link>
                  ) : (
                    <span className="truncate text-body font-semibold text-text-primary">{host}</span>
                  )}
                  <p className="mt-1 text-small text-text-secondary">
                    {m.lastRunAt ? `Last checked ${DATE.format(new Date(m.lastRunAt))}` : "First rescan within the hour"}
                    {m.lastAlertAt ? ` · Last alert ${DATE.format(new Date(m.lastAlertAt))}` : ""}
                  </p>
                </div>
                <form action={stopWatching.bind(null, m.id)}>
                  <Button type="submit" variant="ghost" aria-label={`Stop watching ${host}`}>
                    Stop watching
                  </Button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
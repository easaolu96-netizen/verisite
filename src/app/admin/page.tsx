import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { STATS_DAYS, loadAdminStats } from "@/lib/admin-stats";
import { loadAdminUsers } from "@/lib/admin-users-load";
import { countByFilter, filterUsers, type AdminUser, type UserFilter } from "@/lib/admin-users";
import { formatNaira } from "@/lib/plans";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { UserRow } from "./UserRow";
import { ProPriceForm } from "./ProPriceForm";
import { PRO_PRICE_MAX_NAIRA, PRO_PRICE_MIN_NAIRA, getProPriceKobo } from "@/lib/settings";
import { withPaystackFee } from "@/lib/paystack/fees";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <div className="mx-auto flex max-w-[1120px] flex-col gap-8 px-4 pb-16 pt-6 lg:pt-12">
      <Suspense fallback={<div className="h-[320px] rounded-md bg-bg-subtle" aria-busy="true" aria-label="Loading" />}>
        <Admin searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const FILTERS: { id: UserFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "free", label: "Free" },
  { id: "pro", label: "Pro" },
  { id: "disabled", label: "Disabled" },
];

async function Admin({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const me = await getCurrentUser().catch(() => null);
  // A 404, not "forbidden", so the page doesn't advertise that it exists.
  if (!me || !isAdmin(me.email)) notFound();

  const query = await searchParams;
  const filter = FILTERS.some((f) => f.id === query.filter) ? (query.filter as UserFilter) : "all";
  const q = typeof query.q === "string" ? query.q.slice(0, 100) : "";

  let stats, users: AdminUser[], proPriceKobo: number;
  try {
    [stats, users, proPriceKobo] = await Promise.all([loadAdminStats(), loadAdminUsers(), getProPriceKobo()]);
  } catch (err) {
    console.error("[admin] load", err);
    return (
      <ErrorMessage tone="error" heading="Couldn't load the admin data">
        Check that every migration up to 0006 has been run in Supabase.
      </ErrorMessage>
    );
  }
  const { days, totals } = stats;
  const counts = countByFilter(users);
  const shown = filterUsers(users, filter, q);
  const href = (f: UserFilter) => `/admin?filter=${f}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  const tiles: [string, string][] = [
    ["Accounts", String(counts.all)],
    ["Pro accounts", String(totals.paidAccounts)],
    [`Scans, last ${STATS_DAYS} days`, String(totals.scans)],
    ["Pro payments", formatNaira(totals.proRevenueKobo / 100)],
    ["Reports unlocked", `${totals.unlocks} (${formatNaira(totals.unlockRevenueKobo / 100)})`],
    ["WhatsApp clicks", String(totals.clicks)],
    ["Watched sites", String(totals.monitors)],
    ["Disabled accounts", String(counts.disabled)],
  ];

  return (
    <>
      <div>
        <h1 className="text-h1 font-semibold text-text-primary lg:text-display">Admin</h1>
        <p className="mt-1 text-small text-text-secondary">
          Money and usage figures cover the last {STATS_DAYS} days, UTC. Only owner accounts can open this page.
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-md border border-border-default p-4">
            <dt className="text-small text-text-secondary">{label}</dt>
            <dd className="mt-1 text-h3 font-semibold tabular-nums text-text-primary">{value}</dd>
          </div>
        ))}
      </dl>

      <ProPriceForm
        currentNaira={proPriceKobo / 100}
        feeNaira={(withPaystackFee(proPriceKobo, "NGN") - proPriceKobo) / 100}
        min={PRO_PRICE_MIN_NAIRA}
        max={PRO_PRICE_MAX_NAIRA}
      />

      <section className="flex flex-col gap-4" aria-labelledby="users-heading">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 id="users-heading" className="text-h2 font-semibold text-text-primary">Users</h2>
            <p className="mt-1 text-small text-text-secondary">Last login, last IP address and scans for every account, newest activity first.</p>
          </div>
          <form method="get" action="/admin" className="flex gap-2">
            <input type="hidden" name="filter" value={filter} />
            <label htmlFor="admin-search" className="sr-only">Search by email or IP</label>
            <input
              id="admin-search"
              name="q"
              defaultValue={q}
              placeholder="Search email or IP"
              className="h-10 w-full rounded-md border border-border-default bg-bg-page px-3 text-small text-text-primary placeholder:text-text-muted md:w-64"
            />
            <button type="submit" className="h-10 rounded-md border border-border-default px-4 text-small font-semibold text-text-primary hover:bg-bg-subtle">
              Search
            </button>
          </form>
        </div>

        <nav aria-label="Filter users" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f.id}
              href={href(f.id)}
              aria-current={filter === f.id ? "page" : undefined}
              className={`rounded-sm border px-3 py-1.5 text-small font-semibold ${
                filter === f.id ? "border-text-primary bg-text-primary text-bg-page" : "border-border-default text-text-primary hover:bg-bg-subtle"
              }`}
            >
              {f.label} <span className="tabular-nums">({counts[f.id]})</span>
            </Link>
          ))}
        </nav>

        {shown.length === 0 ? (
          <p className="rounded-md border border-dashed border-border-default px-4 py-6 text-center text-small text-text-secondary">
            No accounts match.
          </p>
        ) : (
          <ul className="divide-y divide-border-default overflow-hidden rounded-md border border-border-default">
            {shown.map((u) => (
              <UserRow key={u.id} user={u} />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="daily-heading">
        <h2 id="daily-heading" className="text-h2 font-semibold text-text-primary">Day by day</h2>
        <div className="overflow-x-auto rounded-md border border-border-default">
          <table className="w-full text-left text-small">
            <thead className="bg-bg-subtle text-text-secondary">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">Day</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">Scans</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">Unlocks</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">WhatsApp clicks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default">
              {days.map((d) => (
                <tr key={d.day}>
                  <th scope="row" className="px-4 py-2 font-normal text-text-primary">{DAY.format(new Date(d.day))}</th>
                  <td className="px-4 py-2 text-right tabular-nums text-text-primary">{d.scans}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-text-primary">{d.unlocks}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-text-primary">{d.clicks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

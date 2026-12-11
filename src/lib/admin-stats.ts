import "server-only";
import { supabaseAdmin } from "./supabase/admin";

export { isAdmin } from "./admin";

export interface DayRow {
  day: string; // YYYY-MM-DD, UTC
  scans: number;
  unlocks: number;
  clicks: number;
}

export interface AdminStats {
  days: DayRow[];
  totals: {
    scans: number;
    unlocks: number;
    unlockRevenueKobo: number;
    /** Pro payments in the period, kept apart by currency (kobo and cents). */
    proRevenueKobo: number;
    proRevenueCents: number;
    clicks: number;
    paidAccounts: number;
    monitors: number;
  };
}

export const STATS_DAYS = 14;

/** Groups timestamps into the last N UTC days, newest first. Exported for tests. */
export function bucketByDay(series: Record<"scans" | "unlocks" | "clicks", string[]>, now = new Date(), days = STATS_DAYS): DayRow[] {
  const rows: DayRow[] = [];
  const index = new Map<string, DayRow>();
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const row = { day: d.toISOString().slice(0, 10), scans: 0, unlocks: 0, clicks: 0 };
    rows.push(row);
    index.set(row.day, row);
  }
  for (const key of ["scans", "unlocks", "clicks"] as const) {
    for (const ts of series[key]) {
      const row = index.get(new Date(ts).toISOString().slice(0, 10));
      if (row) row[key]++;
    }
  }
  return rows;
}

export async function loadAdminStats(now = new Date()): Promise<AdminStats> {
  const db = supabaseAdmin();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (STATS_DAYS - 1))).toISOString();

  const [scans, unlocks, clicks, paid, monitors, pro] = await Promise.all([
    // Counted per day in usage_daily, because the reports themselves are deleted by the cleanup.
    db.from("usage_daily").select("day, scans").gte("day", since.slice(0, 10)),
    db.from("payments").select("paid_at, amount").eq("type", "report").eq("status", "success").gte("paid_at", since).limit(20000),
    db.from("whatsapp_clicks").select("created_at").gte("created_at", since).limit(20000),
    db.from("profiles").select("id", { count: "exact", head: true }).eq("plan", "pro"),
    db.from("monitors").select("id", { count: "exact", head: true }),
    db.from("payments").select("amount, currency").eq("type", "subscription").eq("status", "success").gte("paid_at", since).limit(20000),
  ]);
  for (const r of [scans, unlocks, clicks, pro]) if (r.error) throw new Error(r.error.message);
  const proSum = (currency: string) => (pro.data ?? []).filter((p) => p.currency === currency).reduce((sum, p) => sum + (p.amount ?? 0), 0);

  const days = bucketByDay(
    {
      scans: [],
      unlocks: (unlocks.data ?? []).map((r) => r.paid_at),
      clicks: (clicks.data ?? []).map((r) => r.created_at),
    },
    now,
  );
  const perDay = new Map((scans.data ?? []).map((r) => [String(r.day), Number(r.scans)]));
  for (const row of days) row.scans = perDay.get(row.day) ?? 0;
  return {
    days,
    totals: {
      scans: days.reduce((sum, d) => sum + d.scans, 0),
      unlocks: unlocks.data?.length ?? 0,
      unlockRevenueKobo: (unlocks.data ?? []).reduce((sum, r) => sum + (r.amount ?? 0), 0),
      proRevenueKobo: proSum("NGN"),
      proRevenueCents: proSum("USD"),
      clicks: clicks.data?.length ?? 0,
      paidAccounts: paid.count ?? 0,
      monitors: monitors.count ?? 0,
    },
  };
}

/**
 * Netlify Scheduled Function: every hour, ask the app to rescan the watched sites that are due.
 * Each site is rescanned once a week; running hourly in small batches spreads the work out.
 * The work itself happens in /api/cron/rescan, protected by CRON_SECRET.
 */
export default async function weeklyRescan() {
  const site = process.env.URL || process.env.NEXT_PUBLIC_SITE_URL;
  const secret = process.env.CRON_SECRET;
  if (!site || !secret) {
    console.error("[weekly-rescan] URL or CRON_SECRET is missing");
    return;
  }
  const res = await fetch(`${site.replace(/\/+$/, "")}/api/cron/rescan`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}` },
  });
  console.log(`[weekly-rescan] ${res.status} ${await res.text()}`);
}

export const config = { schedule: "@hourly" };

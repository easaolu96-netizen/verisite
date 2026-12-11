import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runDueRescans } from "@/lib/monitor/run";
import { runCleanup } from "@/lib/cleanup";

export const maxDuration = 60;

/** Only the scheduled function knows CRON_SECRET. Constant-time compare so the check leaks nothing. */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  if (!secret || secret.length < 16) return false;
  const a = Buffer.from(`Bearer ${secret}`);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * POST /api/cron/rescan
 * Called every hour by netlify/functions/weekly-rescan.mts. Deletes expired reports, then
 * rescans a few sites that are due.
 */
export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // Cleanup runs first and on its own, so a failing rescan can't stop old reports being deleted.
  let cleanup = null;
  try {
    cleanup = await runCleanup();
  } catch (err) {
    console.error("[cron] cleanup failed", err);
  }
  try {
    const results = await runDueRescans();
    return NextResponse.json({ ok: true, cleanup, results });
  } catch (err) {
    console.error("[cron] rescan failed", err);
    return NextResponse.json({ error: "Rescan failed" }, { status: 500 });
  }
}

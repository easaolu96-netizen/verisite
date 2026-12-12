import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { PRO_PRICE_KOBO } from "./plans";
import { DEFAULT_PRO_DAYS } from "./pro";
import { DEFAULT_PRO_SCANS_PER_DAY } from "./scan-limits";

/**
 * The Pro plan as the owner sets it in /admin: price, how long one payment lasts, scans a day.
 * Read fresh from the database every time (no caching), because checkout charges and the scan
 * limiter enforce whatever this returns: a stale copy could show one thing and do another.
 * Missing or bad values fall back to the defaults, so the site keeps working before the
 * migrations are run.
 */
export interface ProSettings {
  priceKobo: number;
  days: number;
  scansPerDay: number;
}

export const DEFAULT_PRO: ProSettings = { priceKobo: PRO_PRICE_KOBO, days: DEFAULT_PRO_DAYS, scansPerDay: DEFAULT_PRO_SCANS_PER_DAY };

/** What the owner may set. Wide enough for any real offer, narrow enough that a typo can't break checkout. */
export const PRO_BOUNDS = {
  priceNaira: { min: 1_000, max: 1_000_000 },
  days: { min: 1, max: 365 },
  scansPerDay: { min: 1, max: 1_000 },
} as const;

const KEYS = { priceKobo: "pro_price_kobo", days: "pro_days", scansPerDay: "pro_scans_per_day" } as const;

const isWhole = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

export function validProPriceKobo(v: unknown): v is number {
  const { min, max } = PRO_BOUNDS.priceNaira;
  return isWhole(v) && v % 100 === 0 && v >= min * 100 && v <= max * 100;
}
export function validProDays(v: unknown): v is number {
  return isWhole(v) && v >= PRO_BOUNDS.days.min && v <= PRO_BOUNDS.days.max;
}
export function validProScansPerDay(v: unknown): v is number {
  return isWhole(v) && v >= PRO_BOUNDS.scansPerDay.min && v <= PRO_BOUNDS.scansPerDay.max;
}

export async function getProSettings(): Promise<ProSettings> {
  try {
    const { data, error } = await supabaseAdmin().from("settings").select("key, value").in("key", Object.values(KEYS));
    if (error) throw new Error(error.message);
    const get = (k: string) => data?.find((r) => r.key === k)?.value;
    const price = get(KEYS.priceKobo);
    const days = get(KEYS.days);
    const scans = get(KEYS.scansPerDay);
    return {
      priceKobo: validProPriceKobo(price) ? price : DEFAULT_PRO.priceKobo,
      days: validProDays(days) ? days : DEFAULT_PRO.days,
      scansPerDay: validProScansPerDay(scans) ? scans : DEFAULT_PRO.scansPerDay,
    };
  } catch (err) {
    console.error("[settings] read failed, using the defaults", err);
    return DEFAULT_PRO;
  }
}

/** Pro's price in kobo (kept for the places that only need the price). */
export async function getProPriceKobo(): Promise<number> {
  return (await getProSettings()).priceKobo;
}

export async function setProSettings(s: ProSettings): Promise<void> {
  if (!validProPriceKobo(s.priceKobo) || !validProDays(s.days) || !validProScansPerDay(s.scansPerDay)) throw new Error("Invalid settings");
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin()
    .from("settings")
    .upsert(
      [
        { key: KEYS.priceKobo, value: s.priceKobo, updated_at: now },
        { key: KEYS.days, value: s.days, updated_at: now },
        { key: KEYS.scansPerDay, value: s.scansPerDay, updated_at: now },
      ],
      { onConflict: "key" },
    );
  if (error) throw new Error(`Could not save: ${error.message}`);
}

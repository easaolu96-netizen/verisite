import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { PRO_PRICE_KOBO } from "./plans";

/**
 * Settings the owner changes from /admin. Read fresh from the database every time (no caching),
 * because the checkout charges whatever this returns: a stale copy could show one price and
 * charge another. One tiny query per pricing view or checkout.
 */

/** The Pro price the owner can set, in naira. */
export const PRO_PRICE_MIN_NAIRA = 1_000;
export const PRO_PRICE_MAX_NAIRA = 1_000_000;

export function validProPriceKobo(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= PRO_PRICE_MIN_NAIRA * 100 && v <= PRO_PRICE_MAX_NAIRA * 100 && v % 100 === 0;
}

/** Pro's price in kobo: the owner's setting, or the built-in ₦15,000 if it's missing or unreadable. */
export async function getProPriceKobo(): Promise<number> {
  try {
    const { data, error } = await supabaseAdmin().from("settings").select("value").eq("key", "pro_price_kobo").maybeSingle();
    if (error) throw new Error(error.message);
    return validProPriceKobo(data?.value) ? data.value : PRO_PRICE_KOBO;
  } catch (err) {
    console.error("[settings] pro price read failed, using the default", err);
    return PRO_PRICE_KOBO;
  }
}

export async function setProPriceKobo(kobo: number): Promise<void> {
  if (!validProPriceKobo(kobo)) throw new Error("Invalid price");
  const { error } = await supabaseAdmin()
    .from("settings")
    .upsert({ key: "pro_price_kobo", value: kobo, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(`Could not save the price: ${error.message}`);
}

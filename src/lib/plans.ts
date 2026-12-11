// Prices and plan wording for /pricing. Change them here.
// The one-off report price follows REPORT_PRICE_KOBO when it's set, so the page and
// the checkout can't drift apart.
import { FREE_SCANS_PER_MONTH, PRO_SCANS_PER_HOUR } from "./scan-limits";
import { FREE_REPORT_HOURS, KEPT_REPORT_DAYS } from "./retention";

export interface PlanInfo {
  id: "free" | "report" | "pro";
  name: string;
  /** Whole units of `currency`. */
  price: number;
  currency: "NGN" | "USD";
  period: string;
  features: string[];
  highlight?: boolean;
}

const reportKobo = Number(process.env.REPORT_PRICE_KOBO);
/** What a report unlock costs, in kobo. Checkout charges this and the webhook checks it was paid in full. */
export const REPORT_PRICE_KOBO = Number.isInteger(reportKobo) && reportKobo > 0 ? reportKobo : 500000;
const REPORT_PRICE_NAIRA = Math.round(REPORT_PRICE_KOBO / 100);

/** Pro, per month, in US dollars. Must match the Paystack plan in PAYSTACK_PLAN_PRO. */
export const PRO_PRICE_USD = 15;

export const PLANS: PlanInfo[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    currency: "NGN",
    period: "forever",
    features: [`${FREE_SCANS_PER_MONTH} scan a month`, "SEO and security scores", "Top 3 problems with fixes", `Kept ${FREE_REPORT_HOURS} hours`],
  },
  {
    id: "report",
    name: "Full report",
    price: REPORT_PRICE_NAIRA,
    currency: "NGN",
    period: "per report",
    features: ["Every problem and fix", "AI fix prompts", "PDF download", `Kept ${KEPT_REPORT_DAYS} days`],
  },
  {
    id: "pro",
    name: "Pro",
    price: PRO_PRICE_USD,
    currency: "USD",
    period: "a month",
    highlight: true,
    features: ["Every report unlocked", `${PRO_SCANS_PER_HOUR} scans an hour`, "Weekly rescans", "Email alerts", `Kept ${KEPT_REPORT_DAYS} days`],
  },
];

/** How many sites each plan can have rescanned every week. The owner (admin) gets ADMIN_MONITOR_LIMIT. */
export const MONITOR_LIMITS = { free: 0, pro: 1 } as const;
export const ADMIN_MONITOR_LIMIT = 50;

const NAIRA = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
const DOLLAR = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function formatNaira(amount: number) {
  return NAIRA.format(amount);
}

export function formatUsd(amount: number) {
  return DOLLAR.format(amount);
}

export function formatPrice(plan: Pick<PlanInfo, "price" | "currency">) {
  return plan.currency === "USD" ? formatUsd(plan.price) : formatNaira(plan.price);
}

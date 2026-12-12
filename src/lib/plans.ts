// Prices and plan wording for /pricing. Change them here.
// Prices are what Verisite receives. Paystack's fee is added on top at checkout (paystack/fees.ts).
// The report price follows REPORT_PRICE_KOBO when it's set, so the page and the checkout can't drift apart.
import { FREE_SCANS_PER_MONTH } from "./scan-limits";
import { FREE_REPORT_HOURS, KEPT_REPORT_DAYS } from "./retention";

export interface PlanInfo {
  id: "free" | "report" | "pro";
  name: string;
  /** Whole naira. */
  price: number;
  period: string;
  features: string[];
  highlight?: boolean;
}

const reportKobo = Number(process.env.REPORT_PRICE_KOBO);
/** What a report unlock costs, in kobo. Checkout charges this and the webhook checks it was paid in full. */
export const REPORT_PRICE_KOBO = Number.isInteger(reportKobo) && reportKobo > 0 ? reportKobo : 500000;
const REPORT_PRICE_NAIRA = Math.round(REPORT_PRICE_KOBO / 100);

/** Pro's price until the owner sets one in /admin (settings.ts), in kobo. */
export const PRO_PRICE_KOBO = 1_500_000;

/** The plans as the pricing page shows them. Pro's price, days and daily scans come from /admin. */
export function plansFor(pro: { priceNaira: number; days: number; scansPerDay: number }): PlanInfo[] {
  return [
    {
      id: "free",
      name: "Free",
      price: 0,
      period: "with an account",
      features: [
        `${FREE_SCANS_PER_MONTH} scan a month`,
        "SEO and security scores",
        "Top 3 problems with fixes",
        `Kept ${FREE_REPORT_HOURS} hours`,
      ],
    },
    {
      id: "report",
      name: "Full report",
      price: REPORT_PRICE_NAIRA,
      period: "per report",
      features: ["Every problem and fix", "AI fix prompts", "PDF download", `Kept ${KEPT_REPORT_DAYS} days`],
    },
    {
      id: "pro",
      name: "Pro",
      price: pro.priceNaira,
      period: `for ${pro.days} day${pro.days === 1 ? "" : "s"}`,
      highlight: true,
      features: [
        "One payment, no auto-renew",
        "Every report unlocked",
        `${pro.scansPerDay} scans a day`,
        "Weekly rescans",
        "Email alerts",
        `Kept ${pro.days} day${pro.days === 1 ? "" : "s"}`,
      ],
    },
  ];
}

/** How many sites each plan can have rescanned every week. The owner (admin) gets ADMIN_MONITOR_LIMIT. */
export const MONITOR_LIMITS = { free: 0, pro: 1 } as const;
export const ADMIN_MONITOR_LIMIT = 50;

const NAIRA = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

export function formatNaira(amount: number) {
  return NAIRA.format(amount);
}

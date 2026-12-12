import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getProSettings, type ProSettings } from "@/lib/settings";
import { plansFor, formatNaira } from "@/lib/plans";
import { pageMeta } from "@/lib/page-meta";
import { Button } from "@/components/ui/Button";
import { PricingCard } from "@/components/ui/PricingCard";
import { paystackConfigured } from "@/lib/paystack/client";
import { BuyProButton } from "./BuyProButton";
import { ScanLink } from "./ScanLink";

export const metadata: Metadata = pageMeta({
  title: "Pricing",
  description: "Scanning is free with an account. Pro is one payment for every report unlocked, daily scans and weekly rescans.",
  path: "/pricing",
});

export default function PricingPage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 pb-20 pt-10 lg:pt-16">
      <h1 className="text-display font-semibold text-text-primary lg:text-display-lg">Pricing</h1>

      {/* The page shell is cached; only the cards wait for the Pro plan the owner sets in /admin. */}
      <Suspense fallback={<div className="h-[420px] max-w-3xl rounded-lg bg-bg-subtle" aria-busy="true" aria-label="Loading plans" />}>
        <PricedPlanCards />
      </Suspense>
    </div>
  );
}

async function PricedPlanCards() {
  // Read fresh on every visit, so the page always shows what checkout will charge.
  await connection();
  return <PlanCards pro={await getProSettings()} />;
}

function PlanCards({ pro }: { pro: ProSettings }) {
  const payments = paystackConfigured();
  return (
    // Two cards: Free and Pro. A single report is still unlocked from the report page itself.
    <div className="grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2">
      {plansFor({ priceNaira: pro.priceKobo / 100, days: pro.days, scansPerDay: pro.scansPerDay })
        .filter((plan) => plan.id !== "report")
        .map((plan) => (
          <PricingCard
            key={plan.id}
            name={plan.name}
            price={formatNaira(plan.price)}
            period={plan.period}
            features={plan.features}
            highlight={plan.highlight}
            action={
              plan.id === "free" ? (
                <ScanLink label="Scan free" />
              ) : plan.id === "pro" && payments ? (
                <BuyProButton label="Go Pro" primary />
              ) : (
                // Not for sale yet: say so on the button itself instead of a separate notice.
                <Button size="lg" variant={plan.highlight ? "primary" : "secondary"} disabled>
                  Coming soon
                </Button>
              )
            }
          />
        ))}
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getProPriceKobo } from "@/lib/settings";
import { PLANS, formatNaira } from "@/lib/plans";
import { pageMeta } from "@/lib/page-meta";
import { Button } from "@/components/ui/Button";
import { PricingCard } from "@/components/ui/PricingCard";
import { paystackConfigured } from "@/lib/paystack/client";
import { BuyProButton } from "./BuyProButton";
import { ScanLink } from "./ScanLink";

export const metadata: Metadata = pageMeta({
  title: "Pricing",
  description: "Scanning is free. Pay once to see every problem in one report, or once for 30 days of Pro with weekly rescans.",
  path: "/pricing",
});

export default function PricingPage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 pb-20 pt-10 lg:pt-16">
      <div>
        <h1 className="text-display font-semibold text-text-primary lg:text-display-lg">Pricing</h1>
        <p className="mt-2 text-body text-text-secondary">Scan free. Pay when you want every fix.</p>
      </div>

      {/* The page shell is cached; only the cards wait for the Pro price the owner sets in /admin. */}
      <Suspense fallback={<PlanCards proNaira={null} />}>
        <PricedPlanCards />
      </Suspense>

      <p className="text-small text-text-muted">
        Paystack&apos;s fee is added at checkout. Pay by card, bank transfer or USSD. Pro doesn&apos;t renew by itself: pay again to add 30
        days.
      </p>
    </div>
  );
}

async function PricedPlanCards() {
  // Read fresh on every visit, so the page always shows what checkout will charge.
  await connection();
  return <PlanCards proNaira={(await getProPriceKobo()) / 100} />;
}

function PlanCards({ proNaira }: { proNaira: number | null }) {
  const payments = paystackConfigured();
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {PLANS.map((plan) => (
        <PricingCard
          key={plan.id}
          name={plan.name}
          price={plan.id === "pro" ? (proNaira === null ? "₦…" : formatNaira(proNaira)) : formatNaira(plan.price)}
          period={plan.period}
          features={plan.features}
          highlight={plan.highlight}
          action={
            plan.id === "free" ? (
              <ScanLink label="Scan free" />
            ) : plan.id === "report" && payments ? (
              // A report is unlocked from the report itself, so this starts with a scan.
              <ScanLink label="Scan, then unlock" signUpLabel="Sign up, then unlock" />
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

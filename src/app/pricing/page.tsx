import type { Metadata } from "next";
import { PLANS, formatPrice } from "@/lib/plans";
import { pageMeta } from "@/lib/page-meta";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PricingCard } from "@/components/ui/PricingCard";
import { paystackConfigured } from "@/lib/paystack/client";
import { proPlanCode } from "@/lib/paystack/plans";
import { SubscribeButton } from "./SubscribeButton";

export const metadata: Metadata = pageMeta({
  title: "Pricing",
  description: "Scanning is free. Pay once to see every problem in one report, or monthly to have your site rescanned every week.",
  path: "/pricing",
});

export default function PricingPage() {
  const payments = paystackConfigured();
  // Pro is only for sale once its Paystack plan code is set.
  const proOnSale = payments && Boolean(proPlanCode());

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 pb-20 pt-10 lg:pt-16">
      <div>
        <h1 className="text-display font-semibold text-text-primary lg:text-display-lg">Pricing</h1>
        <p className="mt-2 text-body text-text-secondary">Scan free. Pay when you want every fix.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PLANS.map((plan) => (
          <PricingCard
            key={plan.id}
            name={plan.name}
            price={formatPrice(plan)}
            period={plan.period}
            features={plan.features}
            highlight={plan.highlight}
            action={
              plan.id === "free" ? (
                <ButtonLink href="/#scan" variant="secondary" size="lg">
                  Scan free
                </ButtonLink>
              ) : plan.id === "report" && payments ? (
                // A report is unlocked from the report itself, so this starts with a scan.
                <ButtonLink href="/#scan" variant="secondary" size="lg">
                  Scan, then unlock
                </ButtonLink>
              ) : plan.id === "pro" && proOnSale ? (
                <SubscribeButton label="Go Pro" primary />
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

      <p className="text-small text-text-muted">Pro is billed in US dollars by card through Paystack.</p>
    </div>
  );
}

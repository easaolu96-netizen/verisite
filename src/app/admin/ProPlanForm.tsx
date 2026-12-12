"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { setProPlan, type AdminActionState } from "./actions";

type Bounds = { min: number; max: number };

/** Owner-only: what Pro costs, how long one payment lasts, and how many scans it gets a day. */
export function ProPlanForm({
  current,
  feeNaira,
  bounds,
}: {
  current: { priceNaira: number; days: number; scansPerDay: number };
  feeNaira: number;
  bounds: { priceNaira: Bounds; days: Bounds; scansPerDay: Bounds };
}) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(setProPlan, { error: null });
  const fields = [
    { name: "naira", label: "Price", prefix: "₦", value: current.priceNaira, b: bounds.priceNaira },
    { name: "days", label: "Days per payment", value: current.days, b: bounds.days },
    { name: "scans", label: "Scans a day", value: current.scansPerDay, b: bounds.scansPerDay },
  ];
  return (
    <section className="flex flex-col gap-3 rounded-md border border-border-default p-4" aria-labelledby="pro-plan-heading">
      <div>
        <h2 id="pro-plan-heading" className="text-h3 font-semibold text-text-primary">
          Pro plan
        </h2>
        <p className="mt-1 text-small text-text-secondary">
          The price is what you receive; buyers pay Paystack&apos;s fee on top (now ₦{feeNaira.toLocaleString("en-NG")}). Payments already
          started keep their price and days.
        </p>
      </div>
      <form action={action} className="flex flex-wrap items-end gap-3">
        {fields.map((f) => (
          <div key={f.name} className="flex flex-col gap-1">
            <label htmlFor={`pro-${f.name}`} className="text-small font-semibold text-text-primary">
              {f.label}
            </label>
            <div className="flex items-center rounded-md border border-border-default focus-within:border-accent-default">
              {f.prefix && (
                <span className="pl-3 text-body text-text-secondary" aria-hidden="true">
                  {f.prefix}
                </span>
              )}
              <input
                id={`pro-${f.name}`}
                name={f.name}
                inputMode="numeric"
                defaultValue={f.value}
                min={f.b.min}
                max={f.b.max}
                required
                disabled={pending}
                className="h-10 w-28 rounded-md bg-bg-page px-2 text-body tabular-nums text-text-primary focus:outline-none"
              />
            </div>
          </div>
        ))}
        <Button type="submit" loading={pending}>
          Save
        </Button>
      </form>
      {state.error && (
        <p role="alert" className="text-small text-status-fail">
          {state.error}
        </p>
      )}
      {!state.error && state.done && (
        <p role="status" className="text-small text-status-pass">
          {state.done}
        </p>
      )}
    </section>
  );
}

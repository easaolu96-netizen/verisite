"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { setProPrice, type AdminActionState } from "./actions";

/** Owner-only: change what Pro costs. Takes effect for the next person who clicks Go Pro. */
export function ProPriceForm({ currentNaira, feeNaira, min, max }: { currentNaira: number; feeNaira: number; min: number; max: number }) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(setProPrice, { error: null });
  return (
    <section className="flex flex-col gap-3 rounded-md border border-border-default p-4" aria-labelledby="price-heading">
      <div>
        <h2 id="price-heading" className="text-h3 font-semibold text-text-primary">
          Pro price
        </h2>
        <p className="mt-1 text-small text-text-secondary">
          What you receive for 30 days of Pro. Buyers pay Paystack&apos;s fee on top (now ₦{feeNaira.toLocaleString("en-NG")}). Payments
          already started keep their price.
        </p>
      </div>
      <form action={action} className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="pro-price" className="text-small font-semibold text-text-primary">
            Price in naira
          </label>
          <div className="flex items-center rounded-md border border-border-default focus-within:border-accent-default">
            <span className="pl-3 text-body text-text-secondary" aria-hidden="true">
              ₦
            </span>
            <input
              id="pro-price"
              name="naira"
              inputMode="numeric"
              defaultValue={currentNaira}
              min={min}
              max={max}
              required
              disabled={pending}
              className="h-10 w-36 rounded-md bg-bg-page px-2 text-body tabular-nums text-text-primary focus:outline-none"
            />
          </div>
        </div>
        <Button type="submit" loading={pending}>
          Save price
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

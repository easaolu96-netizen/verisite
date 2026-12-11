"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { startReportCheckout, type UnlockState } from "@/app/report/[id]/actions";

/** Email for the Paystack receipt, then off to Paystack's checkout. No account needed. */
export function UnlockForm({ scanId, defaultEmail }: { scanId: string; defaultEmail?: string }) {
  const [state, action, pending] = useActionState<UnlockState, FormData>(startReportCheckout.bind(null, scanId), { error: null });
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <TextField
        id="unlock-email"
        name="email"
        type="email"
        label="Email for your receipt"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="you@gmail.com"
        // React resets the form after the action. Keep what they typed when it fails.
        key={state.email ?? defaultEmail ?? ""}
        defaultValue={state.email ?? defaultEmail}
        disabled={pending}
        error={state.error}
      />
      <Button type="submit" size="lg" loading={pending} className="w-full">
        {pending ? "Opening Paystack..." : "Unlock full report"}
      </Button>
    </form>
  );
}

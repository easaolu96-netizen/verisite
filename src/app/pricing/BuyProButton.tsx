"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { buyPro, type BuyProState } from "./actions";

export function BuyProButton({ label, primary }: { label: string; primary: boolean }) {
  const [state, action, pending] = useActionState<BuyProState>(buyPro, { error: null });
  return (
    <form action={action} className="flex flex-col gap-2">
      <Button type="submit" size="lg" variant={primary ? "primary" : "secondary"} loading={pending} className="w-full">
        {pending ? "Opening Paystack..." : label}
      </Button>
      {state.error && (
        <p role="alert" className="text-small text-status-fail">
          {state.error}
        </p>
      )}
    </form>
  );
}

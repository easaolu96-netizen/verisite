"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { startSubscription, type SubscribeState } from "./actions";

export function SubscribeButton({ label, primary }: { label: string; primary: boolean }) {
  const [state, action, pending] = useActionState<SubscribeState>(startSubscription, { error: null });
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

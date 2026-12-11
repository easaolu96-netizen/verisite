"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { ErrorMessage } from "@/components/ui/ErrorMessage";

const EVERY_MS = 3000;
const GIVE_UP_AFTER = 20; // about a minute

/**
 * Shown after Paystack sends the buyer back. Coming back from Paystack proves nothing, so this
 * page doesn't unlock anything: it re-reads the page until the webhook has done it.
 */
export function PaymentPending({ what, contact }: { what: string; contact: React.ReactNode }) {
  const router = useRouter();
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (tries >= GIVE_UP_AFTER) return;
    const t = setTimeout(() => {
      router.refresh();
      setTries((n) => n + 1);
    }, EVERY_MS);
    return () => clearTimeout(t);
  }, [tries, router]);

  if (tries >= GIVE_UP_AFTER) {
    return (
      <ErrorMessage tone="warning" heading="Still waiting for Paystack">
        Your payment hasn&apos;t been confirmed yet. If you were charged, it usually shows up within a few minutes: reload
        this page later. Still nothing? {contact}
      </ErrorMessage>
    );
  }

  return (
    <div role="status" className="no-print flex items-start gap-3 rounded-md border border-border-default bg-bg-subtle px-4 py-3">
      <Icon name="spinner" className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="text-small">
        <p className="font-semibold text-text-primary">Confirming your payment</p>
        <p className="mt-1 text-text-secondary">
          Waiting for Paystack to confirm it. {what} as soon as it does. Keep this page open.
        </p>
      </div>
    </div>
  );
}

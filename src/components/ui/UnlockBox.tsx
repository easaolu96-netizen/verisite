import { Button } from "./Button";
import { Icon } from "./Icon";

/**
 * Figma "Unlock box", free view only. `checkout` is the payment form; without it
 * (Paystack not set up) the button stays disabled rather than leading nowhere.
 */
export function UnlockBox({
  lockedCount,
  price,
  fee,
  builder,
  checkout,
}: {
  lockedCount: number;
  price: string;
  /** Paystack's fee, shown under the price because the buyer pays it. */
  fee?: string;
  /** "Lovable" etc., so the first line matches their platform. */
  builder: string | null;
  checkout?: React.ReactNode;
}) {
  return (
    <div id="unlock" className="no-print flex scroll-mt-24 flex-col gap-4 rounded-md border-2 border-text-primary bg-bg-page p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-h2 font-semibold text-text-primary">
            <Icon name="lock" className="h-5 w-5" />
            {lockedCount} more problem{lockedCount === 1 ? "" : "s"}
          </p>
          <p className="mt-1 text-small text-text-secondary">
            Every fix{builder ? ` for ${builder}` : ""}, AI prompts and PDF.
          </p>
        </div>
        <div className="text-right">
          <p className="text-display font-semibold tabular-nums text-text-primary">{price}</p>
          {fee && <p className="text-small text-text-secondary">+ {fee} Paystack fee</p>}
        </div>
      </div>
      {checkout ?? (
        <Button size="lg" disabled className="w-full">
          Coming soon
        </Button>
      )}
    </div>
  );
}

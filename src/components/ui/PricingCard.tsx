import { Icon } from "./Icon";

/**
 * Figma "Pricing card". The highlighted plan gets a dark 2 px border instead of a
 * "most popular" badge. `action` is the button, or whatever stands in for it.
 */
export function PricingCard({
  name,
  price,
  period,
  features,
  highlight = false,
  action,
}: {
  name: string;
  price: string;
  period: string;
  features: string[];
  highlight?: boolean;
  action: React.ReactNode;
}) {
  return (
    <div
      className={`flex flex-col gap-6 rounded-lg bg-bg-page p-6 ${
        highlight ? "border-2 border-text-primary" : "border border-border-default"
      }`}
    >
      <h2 className="text-h3 font-semibold text-text-primary">{name}</h2>
      <p className="-mt-4 flex items-baseline gap-2">
        <span className="text-display font-semibold tabular-nums text-text-primary">{price}</span>
        <span className="text-small text-text-secondary">{period}</span>
      </p>
      <ul className="flex flex-1 flex-col gap-3 border-t border-border-default pt-6">
        {features.map((f) => (
          <li key={f} className="flex gap-2 text-small text-text-primary">
            <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-status-pass" />
            {f}
          </li>
        ))}
      </ul>
      <div className="[&>*]:w-full">{action}</div>
    </div>
  );
}

import { Icon } from "./Icon";

/**
 * Figma "WhatsApp button". Always a link to wa.me (never email or a form), in a new tab.
 * sm sits next to a failed check, lg in the fix banner. Dark green text keeps contrast on the green.
 */
export function WhatsAppButton({
  href,
  size = "sm",
  label = "Fix this for me",
  className = "",
  placement,
}: {
  href: string;
  size?: "sm" | "lg";
  label?: string;
  className?: string;
  /** Where the button sits, for the click count on the admin page. */
  placement?: "banner" | "check";
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-wa-placement={placement}
      className={`inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-sm bg-whatsapp-default font-semibold text-whatsapp-text hover:bg-whatsapp-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-default ${
        size === "lg" ? "h-12 px-6 text-body" : "h-8 px-3 text-small"
      } ${className}`}
    >
      <Icon name="whatsapp" className={size === "lg" ? "h-5 w-5" : "h-4 w-4"} />
      {label}
      <span className="sr-only"> (opens WhatsApp)</span>
    </a>
  );
}

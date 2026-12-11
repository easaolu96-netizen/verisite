import { WhatsAppButton } from "./WhatsAppButton";

/** Figma "Fix banner": top of every report with problems. Stacks on phones, one row on desktop. */
export function FixBanner({ href }: { href: string }) {
  return (
    <div className="no-print flex flex-col gap-4 rounded-md border border-border-default bg-bg-subtle p-4 sm:flex-row sm:items-center sm:p-6">
      <div className="min-w-0 flex-1">
        <p className="text-h3 font-semibold text-text-primary">Want it fixed for you?</p>
        <p className="mt-1 text-small text-text-secondary">Send this report on WhatsApp. I&apos;ll quote and fix it.</p>
      </div>
      <WhatsAppButton href={href} size="lg" placement="banner" className="w-full sm:w-auto" />
    </div>
  );
}

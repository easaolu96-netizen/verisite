import Link from "next/link";

export function LogoMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="6" className="fill-text-primary" />
      <path
        d="M9 16.5l4.5 4.5L23 11.5"
        fill="none"
        className="stroke-bg-page"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Mark + "Verisite" wordmark. Links home unless `asLink` is false. */
export function Logo({ asLink = true }: { asLink?: boolean }) {
  const content = (
    <>
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-tight text-text-primary">Verisite</span>
    </>
  );
  if (!asLink) return <span className="flex items-center gap-2">{content}</span>;
  return (
    <Link href="/" className="flex items-center gap-2">
      {content}
    </Link>
  );
}

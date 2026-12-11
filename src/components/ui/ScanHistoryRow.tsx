import Link from "next/link";
import { MiniScore } from "./MiniScore";
import { Icon } from "./Icon";

/** Figma "Scan history row": site and date on the left, both scores, then the row's actions. */
export function ScanHistoryRow({
  href,
  host,
  meta,
  seoScore,
  securityScore,
  action,
}: {
  href: string;
  host: string;
  /** e.g. "9 Dec 2026 · Lovable" */
  meta: string;
  seoScore: number;
  securityScore: number;
  action?: React.ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <Link href={href} className="group inline-flex max-w-full items-center gap-1 text-body font-semibold text-text-primary hover:text-accent-default">
          <span className="truncate">{host}</span>
          <Icon name="arrow" className="h-3.5 w-3.5 shrink-0 text-text-secondary group-hover:text-accent-default" />
        </Link>
        <p className="mt-1 text-small text-text-secondary">{meta}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <MiniScore label="SEO" score={seoScore} />
        <MiniScore label="Security" score={securityScore} />
      </div>
      {action}
    </li>
  );
}

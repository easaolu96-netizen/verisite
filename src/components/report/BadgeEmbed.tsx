import { CopyButton } from "@/components/CopyButton";

/** Shown on reports that earned the badge: a preview and the HTML to paste into their site. */
export function BadgeEmbed({ badgeUrl, reportUrl }: { badgeUrl: string; reportUrl: string }) {
  const snippet = `<a href="${reportUrl}" target="_blank" rel="noopener"><img src="${badgeUrl}" alt="Passed by Verisite" height="20"></a>`;
  return (
    <section className="no-print flex flex-col gap-3 rounded-md border border-border-default p-4 sm:p-6">
      <div>
        <h2 className="text-h3 font-semibold text-text-primary">Show that your site passed</h2>
        <p className="mt-1 text-small text-text-secondary">
          This site scored B or higher on both SEO and security. Add this badge to your footer. It links to this report.
        </p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- the badge is an SVG from our own route, nothing to optimise */}
      <img src={badgeUrl} alt="Passed by Verisite" height={20} className="h-5 w-auto self-start" />
      <pre className="overflow-x-auto rounded-sm bg-bg-subtle p-3 text-mono text-text-primary">{snippet}</pre>
      <CopyButton text={snippet} label="Copy badge HTML" className="self-start" />
    </section>
  );
}

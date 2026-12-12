import { Logo } from "./Logo";

/**
 * Only what the top bar doesn't already have: who we are, how to reach us, and how a site
 * owner asks us to stop scanning their site. Page links live in the top bar, once.
 */
export function Footer({ contactEmail }: { contactEmail: string }) {
  const optOut = `mailto:${contactEmail}?subject=${encodeURIComponent("Please stop scanning my site")}`;
  return (
    <footer className="border-t border-border-default bg-bg-subtle">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-8 text-small text-text-secondary sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Logo asLink={false} />
          <span>SEO and security checks for AI-built apps</span>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <a href={`mailto:${contactEmail}`} className="hover:text-text-primary">
            {contactEmail}
          </a>
          <a href={optOut} className="hover:text-text-primary">
            Stop scans of my site
          </a>
        </div>
      </div>
    </footer>
  );
}

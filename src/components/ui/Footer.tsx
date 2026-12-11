import Link from "next/link";
import { Logo } from "./Logo";
import type { NavLink } from "./Navbar";

export type FooterColumn = { title: string; links: NavLink[] };

export function Footer({ columns, contactEmail }: { columns: FooterColumn[]; contactEmail: string }) {
  return (
    <footer className="border-t border-border-default bg-bg-subtle">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
        <div className="flex flex-col gap-6 sm:flex-row sm:justify-between sm:gap-12">
          <div className="max-w-sm">
            <Logo asLink={false} />
            <p className="mt-2 text-small text-text-secondary">SEO and security checks for AI-built apps.</p>
          </div>

          <div className="flex flex-wrap gap-x-12 gap-y-6">
            {columns.map((col) => (
              <div key={col.title}>
                <p className="text-small font-semibold text-text-primary">{col.title}</p>
                <ul className="mt-2 space-y-2">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-small text-text-secondary hover:text-text-primary">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div>
              <p className="text-small font-semibold text-text-primary">Contact</p>
              <a href={`mailto:${contactEmail}`} className="mt-2 inline-block text-small text-accent-default underline hover:text-accent-hover">
                {contactEmail}
              </a>
            </div>
          </div>
        </div>

        <p className="mt-6 border-t border-border-default pt-4 text-small text-text-secondary">
          {/* No year on purpose: new Date() here blocks static prerendering in this Next version. */}
          © Verisite
        </p>
      </div>
    </footer>
  );
}

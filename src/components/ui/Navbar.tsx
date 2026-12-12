"use client";

import { useLoggedIn } from "@/lib/use-logged-in";
import { InstallButton } from "@/components/InstallButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Logo } from "./Logo";
import { ButtonLink } from "./Button";

export type NavLink = { href: string; label: string };

/**
 * Top bar, stuck to the top while scrolling. On computers: page links, Install, the colour
 * switch and the one outlined button. On phones the page links live in the bottom tab bar
 * (MobileTabBar), so the top keeps only the logo, Install and the colour switch.
 */
export function Navbar({ links: allLinks, action }: { links: NavLink[]; action?: NavLink }) {
  // The layout is the same for everyone (so pages stay cached); swap "Log in" for the
  // dashboard once the server confirms a login.
  const loggedIn = useLoggedIn();
  const links = loggedIn ? allLinks.map((l) => (l.href === "/login" ? { href: "/dashboard", label: "Your scans" } : l)) : allLinks;

  return (
    <header className="no-print sticky top-0 z-40 border-b border-border-default bg-bg-page/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4 sm:h-16">
        <Logo />

        <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
          {links.map((l) => (
            <ButtonLink key={l.href} href={l.href} variant="ghost">
              {l.label}
            </ButtonLink>
          ))}
          <InstallButton />
          <ThemeToggle />
          {action && (
            <ButtonLink href={action.href} variant="secondary" className="ml-1">
              {action.label}
            </ButtonLink>
          )}
        </nav>

        <div className="flex items-center gap-1 sm:hidden">
          <InstallButton compact />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

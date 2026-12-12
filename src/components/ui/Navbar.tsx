"use client";

import { useLoggedIn } from "@/lib/use-logged-in";
import { InstallButton } from "@/components/InstallButton";
import { useState } from "react";
import Link from "next/link";
import { Logo } from "./Logo";
import { ButtonLink, buttonClasses } from "./Button";
import { Icon } from "./Icon";

export type NavLink = { href: string; label: string };

/**
 * Top bar. Text links are ghost buttons and `action` is the one outlined button on the right
 * (Log in / Dashboard in the design). Below 640 px everything moves into a menu.
 */
export function Navbar({ links: allLinks, action }: { links: NavLink[]; action?: NavLink }) {
  // The layout is the same for everyone (so pages stay cached); swap "Log in" for the
  // dashboard in the browser once we can see a login cookie.
  const loggedIn = useLoggedIn();
  const links = loggedIn ? allLinks.map((l) => (l.href === "/login" ? { href: "/dashboard", label: "Your scans" } : l)) : allLinks;
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="border-b border-border-default bg-bg-page">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:py-3">
        <Logo />

        <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
          {links.map((l) => (
            <ButtonLink key={l.href} href={l.href} variant="ghost">
              {l.label}
            </ButtonLink>
          ))}
          <InstallButton />
          {action && (
            <ButtonLink href={action.href} variant="secondary">
              {action.label}
            </ButtonLink>
          )}
        </nav>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          className={`${buttonClasses({ variant: "ghost", className: "h-11 w-11 px-0" })} sm:hidden ${open ? "bg-bg-subtle" : ""}`}
        >
          <Icon name={open ? "x" : "menu"} className="h-5 w-5" />
        </button>
      </div>

      {open && (
        <nav id="mobile-menu" className="flex flex-col gap-1 border-t border-border-default px-4 pb-4 pt-2 sm:hidden" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={close} className={buttonClasses({ variant: "ghost", size: "lg", className: "justify-start px-4" })}>
              {l.label}
            </Link>
          ))}
          <InstallButton className="w-full justify-start px-4" onDone={close} />
          {action && (
            <Link href={action.href} onClick={close} className={buttonClasses({ variant: "secondary", size: "lg", className: "w-full" })}>
              {action.label}
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}

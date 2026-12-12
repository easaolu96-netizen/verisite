"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";
import { useLoggedIn } from "@/lib/use-logged-in";

type Tab = { href: string; label: string; icon: IconName; match: (path: string) => boolean };

/**
 * Phones only: the main pages as a tab bar at the bottom, where a thumb reaches, like an app.
 * Replaces the hamburger menu, so every page is one tap away and the current one is marked.
 * Sits above the iPhone home indicator (safe-area inset).
 */
export function MobileTabBar() {
  const path = usePathname();
  const loggedIn = useLoggedIn();
  const tabs: Tab[] = [
    { href: "/", label: "Scan", icon: "scan", match: (p) => p === "/" || p.startsWith("/report") },
    { href: "/sample-report", label: "Sample", icon: "report", match: (p) => p === "/sample-report" },
    { href: "/pricing", label: "Pricing", icon: "tag", match: (p) => p === "/pricing" },
    { href: "/about", label: "About", icon: "about", match: (p) => p === "/about" },
    loggedIn
      ? { href: "/dashboard", label: "Your scans", icon: "user", match: (p) => p.startsWith("/dashboard") || p.startsWith("/admin") }
      : {
          href: "/login",
          label: "Log in",
          icon: "user",
          match: (p) => ["/login", "/signup", "/forgot-password", "/reset-password"].includes(p),
        },
  ];

  return (
    <nav
      aria-label="Main"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-border-default bg-bg-page/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5">
        {tabs.map((t) => {
          const active = t.match(path);
          return (
            <li key={t.label}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  active ? "text-accent-default" : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Icon name={t.icon} className="h-[22px] w-[22px]" />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

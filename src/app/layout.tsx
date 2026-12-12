import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Navbar, type NavLink } from "@/components/ui/Navbar";
import { Footer } from "@/components/ui/Footer";
import { CONTACT_EMAIL } from "@/lib/site";
import { Suspense } from "react";
import { MobileTabBar } from "@/components/ui/MobileTabBar";
import { THEME_SCRIPT } from "@/components/ThemeToggle";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

// Self-hosted by next/font, so visitors' browsers never call Google.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Verisite: SEO and security check for AI-built apps",
    template: "%s | Verisite",
  },
  description:
    "Paste a link to your Lovable, Bolt, Replit, Base44 or v0 app. See what Google and attackers can see, in plain English, with steps to fix each problem.",
  applicationName: "Verisite",
  // Explicit icons here replace Next.js's own icon.svg/apple-icon detection, so icon.svg
  // (the Verisite mark, also used as the home-screen icon by /icons/*) is named here too.
  icons: { icon: "/icon.svg", apple: "/icons/192" },
  // Installed on a phone's home screen it opens like an app (manifest.ts sets the rest).
  appleWebApp: { capable: true, title: "Verisite", statusBarStyle: "default" },
};

// The browser bar on phones matches the page; the theme script updates it when someone picks a mode.
// Hex because browsers read it raw (globals.css --color-bg-page). viewport-fit lets the tab bar
// sit above the iPhone home indicator.
export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

// "Log in" becomes "Your scans" in the browser once the server confirms a login (Navbar).
const NAV_LINKS: NavLink[] = [
  { href: "/sample-report", label: "Sample report" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  { href: "/login", label: "Log in" },
];
const NAV_ACTION: NavLink = { href: "/#scan", label: "Scan your app" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the theme script sets data-theme before React loads, on purpose.
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      {/* On phones the bottom tab bar is fixed, so leave room for it (and the home indicator). */}
      <body className="flex min-h-dvh flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] antialiased sm:pb-0">
        <Navbar links={NAV_LINKS} action={NAV_ACTION} />
        <main className="flex-1">{children}</main>
        <Footer contactEmail={CONTACT_EMAIL} />
        {/* Reads the current page to highlight its tab, so it needs its own Suspense boundary. */}
        <Suspense fallback={null}>
          <MobileTabBar />
        </Suspense>
      </body>
    </html>
  );
}

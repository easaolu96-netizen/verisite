import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Navbar, type NavLink } from "@/components/ui/Navbar";
import { Footer, type FooterColumn } from "@/components/ui/Footer";
import { CONTACT_EMAIL } from "@/lib/site";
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
};

// "Log in" stays static: the proxy sends people who are already logged in straight to /dashboard.
const NAV_LINKS: NavLink[] = [
  { href: "/sample-report", label: "Sample report" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  { href: "/login", label: "Log in" },
];
const NAV_ACTION: NavLink = { href: "/#scan", label: "Scan your app" };
const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "Verisite",
    links: [
      { href: "/#scan", label: "Scan your app" },
      { href: "/sample-report", label: "Sample report" },
      { href: "/pricing", label: "Pricing" },
      { href: "/about", label: "About" },
      { href: "/dashboard", label: "Your scans" },
    ],
  },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-dvh flex-col antialiased">
        <Navbar links={NAV_LINKS} action={NAV_ACTION} />
        <main className="flex-1">{children}</main>
        <Footer columns={FOOTER_COLUMNS} contactEmail={CONTACT_EMAIL} />
      </body>
    </html>
  );
}

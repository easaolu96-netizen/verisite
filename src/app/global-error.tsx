"use client"; // Error boundaries must be Client Components.
/* eslint-disable @next/next/no-html-link-for-pages -- the root layout crashed, so links here do a full page load on purpose instead of client navigation. */

// Replaces the root layout when the layout itself fails, so it brings its own <html>, styles
// and a plain header. The Inter font isn't loaded here: the system font fallback is fine for this page.
import "./globals.css";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { LogoMark } from "@/components/ui/Logo";
import { StatusPage } from "@/components/ui/StatusPage";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col antialiased">
        <title>Something broke | Verisite</title>
        <header className="border-b border-border-default">
          <a href="/" className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 text-[17px] font-semibold text-text-primary">
            <LogoMark />
            Verisite
          </a>
        </header>
        <main className="flex-1">
          <StatusPage
            code="500"
            heading="Something broke on our side"
            actions={
              <>
                <Button size="lg" onClick={() => retry()}>
                  Try again
                </Button>
                <a href="/" className="inline-flex h-12 items-center rounded-sm border border-border-default px-6 text-body font-semibold text-text-primary hover:bg-bg-subtle">
                  Go to the home page
                </a>
              </>
            }
          >
            <p>Verisite couldn&apos;t load. It&apos;s not something you did. Try again in a minute.</p>
          </StatusPage>
        </main>
      </body>
    </html>
  );
}

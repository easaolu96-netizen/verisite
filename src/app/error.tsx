"use client"; // Error boundaries must be Client Components.

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { StatusPage } from "@/components/ui/StatusPage";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // In production Next.js replaces server error messages with a digest, so this never shows internals.
  // The code lets someone quote it when they get in touch, and it matches the server log.
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;

  return (
    <StatusPage
      code="500"
      heading="Something broke on our side"
      actions={
        <>
          <Button size="lg" onClick={() => retry()}>
            Try again
          </Button>
          <ButtonLink href="/" variant="secondary" size="lg">
            Go to the home page
          </ButtonLink>
        </>
      }
    >
      <p>This page couldn&apos;t load. It&apos;s not something you did. Trying again usually works.</p>
      {digest && (
        <p className="mt-3 text-small">
          Error code: <code className="rounded-sm bg-bg-subtle px-1.5 py-0.5 font-mono text-mono text-text-primary">{digest}</code>
        </p>
      )}
    </StatusPage>
  );
}

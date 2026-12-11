import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import { StatusPage } from "@/components/ui/StatusPage";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <StatusPage
      code="404"
      heading="Page not found"
      actions={
        <>
          <ButtonLink href="/#scan" size="lg">
            Scan your app
          </ButtonLink>
          <ButtonLink href="/sample-report" variant="secondary" size="lg">
            See a sample report
          </ButtonLink>
        </>
      }
    >
      <p>There&apos;s nothing at this address. The link may have a typo, or the page was moved.</p>
    </StatusPage>
  );
}

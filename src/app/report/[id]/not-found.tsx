import { ButtonLink } from "@/components/ui/Button";
import { StatusPage } from "@/components/ui/StatusPage";

export default function ReportNotFound() {
  return (
    <StatusPage
      code="404"
      heading="Report not found"
      actions={
        <>
          <ButtonLink href="/#scan" size="lg">
            Run a new scan
          </ButtonLink>
          <ButtonLink href="/dashboard" variant="secondary" size="lg">
            Your scans
          </ButtonLink>
        </>
      }
    >
      <p>
        Check the link is complete: report links are long and sometimes get cut off when shared. The report may also
        been deleted: free reports are kept for 24 hours, and paid and Pro reports for 30 days. Scanning the site again
        only takes about 15 seconds.
      </p>
    </StatusPage>
  );
}

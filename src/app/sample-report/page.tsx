import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import { SITE_URL } from "@/lib/site";
import { pageMeta } from "@/lib/page-meta";
import { getSampleReport } from "@/lib/sample-report";
import { ReportView } from "@/components/report/ReportView";

export const metadata: Metadata = pageMeta({
  title: "Sample report",
  description: "A full Verisite report for a demo Lovable app, so you can see what you get before you scan.",
  path: "/sample-report",
});

export default async function SampleReportPage() {
  const report = await getSampleReport();
  return (
    <ReportView
      report={report}
      createdAt={report.scannedAt}
      // The sample shows everything a paid report contains (the Pricing page says so).
      access={{ unlocked: true, lockedIds: new Set() }}
      reportUrl={`${SITE_URL}/sample-report`}
      banner={
        <div className="no-print flex justify-end">
          <ButtonLink href="/#scan">Scan your app</ButtonLink>
        </div>
      }
      // The sample is demo content; the real url/date/platform header would be noise here.
      showHeader={false}
    />
  );
}

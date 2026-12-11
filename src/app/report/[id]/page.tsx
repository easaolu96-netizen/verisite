import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getScan } from "@/lib/scans";
import { getViewer } from "@/lib/viewer";
import { deletesAt } from "@/lib/retention";
import { reportForViewer } from "@/lib/report-access";
import { SITE_URL } from "@/lib/site";
import { paystackConfigured } from "@/lib/paystack/client";
import { getPaymentStatus } from "@/lib/paystack/checkout";
import { ReportView } from "@/components/report/ReportView";
import { UnlockForm } from "@/components/report/UnlockForm";
import { PaymentPending } from "@/components/report/PaymentPending";
import { PaymentHelpLink } from "@/components/report/PaymentHelpLink";
import { ErrorMessage } from "@/components/ui/ErrorMessage";

export const metadata: Metadata = {
  title: "Scan report",
  // Reports are shared by link. They shouldn't show up in Google for someone else's site name.
  robots: { index: false, follow: false },
};

export default async function ReportPage({ params, searchParams }: PageProps<"/report/[id]">) {
  const { id } = await params;
  const scan = await getScan(id);
  if (!scan) notFound();

  // Full report: this one was paid for, or the viewer is on Pro, or it's the owner.
  const viewer = await getViewer();
  const user = viewer.user;
  const unlocked = scan.isUnlocked || viewer.access === "pro" || viewer.access === "admin";
  const { report, access } = reportForViewer(scan, unlocked);

  // When the hourly cleanup will delete this report. Paid-for, Pro and owner reports are kept
  // longer. Another account's report: we don't know their plan here, so say nothing.
  const own = scan.userId !== null && scan.userId === user?.id;
  const kept = scan.isUnlocked || (own && (viewer.access === "pro" || viewer.access === "admin"));
  const deletion = kept || own || scan.userId === null ? deletesAt(scan.createdAt, kept) : null;

  // Paystack sends the buyer back with ?reference=... That alone proves nothing, so it only
  // decides which message to show. The webhook is what unlocks the report.
  const ref = (await searchParams).reference;
  const reference = typeof ref === "string" ? ref : null;
  let notice: React.ReactNode = null;
  if (reference && !unlocked) {
    const payment = await getPaymentStatus(reference).catch(() => null);
    if (payment && payment.scanId === scan.id) {
      notice =
        payment.status === "failed" ? (
          <ErrorMessage tone="error" heading="Payment not completed">
            Paystack didn&apos;t confirm the full amount for this report, so it is still locked. If money left your
            account, <PaymentHelpLink reference={reference} />
          </ErrorMessage>
        ) : (
          <PaymentPending what="The full report appears here" contact={<PaymentHelpLink reference={reference} />} />
        );
    }
  }

  return (
    <ReportView
      report={report}
      createdAt={scan.createdAt}
      deletesAt={deletion ? { at: deletion.toISOString(), kept } : undefined}
      access={access}
      reportUrl={`${SITE_URL}/report/${scan.id}`}
      scanId={scan.id}
      banner={notice}
      checkout={paystackConfigured() ? <UnlockForm scanId={scan.id} defaultEmail={user?.email ?? undefined} /> : undefined}
    />
  );
}

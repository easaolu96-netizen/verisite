import type { Metadata } from "next";
import { getProSettings } from "@/lib/settings";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getMyBilling, listMyMonitors, listMyScans } from "@/lib/dashboard";
import { getPaymentStatus } from "@/lib/paystack/checkout";
import { PaymentPending } from "@/components/report/PaymentPending";
import { PaymentHelpLink } from "@/components/report/PaymentHelpLink";
import { DashboardView } from "./DashboardView";
import { isAdmin } from "@/lib/admin";

export const metadata: Metadata = {
  title: "Your scans",
  robots: { index: false, follow: false },
};

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <div className="mx-auto flex max-w-[880px] flex-col gap-6 px-4 pb-16 pt-6 lg:pt-12">
      {/* The session is read per request, so everything that depends on it streams in behind this boundary. */}
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [scans, billing, monitors, query, pro] = await Promise.all([listMyScans(), getMyBilling(user.id), listMyMonitors(), searchParams, getProSettings()]);

  let notice: React.ReactNode = null;
  if (typeof query.reference === "string") {
    // Back from paying for Pro. The days are added only when Paystack's webhook confirms it.
    const payment = await getPaymentStatus(query.reference).catch(() => null);
    if (payment?.type === "pro" && payment.status === "pending") {
      notice = <PaymentPending what="Your Pro days show here" contact={<PaymentHelpLink reference={query.reference} />} />;
    }
  }

  return <DashboardView email={user.email} billing={billing} pro={pro} scans={scans} monitors={monitors} notice={notice} admin={isAdmin(user.email)} />;
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading your scans">
      <div className="h-10 w-48 rounded-sm bg-bg-subtle" />
      <div className="h-[220px] rounded-md border border-border-default bg-bg-subtle" />
    </div>
  );
}

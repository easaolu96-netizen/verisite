import { Icon } from "@/components/ui/Icon";

// Shown while a saved report loads: right after a scan, or when someone opens a shared link.
export default function ReportLoading() {
  return (
    <div className="mx-auto max-w-[560px] px-4 py-10 lg:py-24">
      <p className="text-small font-medium text-text-secondary">Scan report</p>
      <p className="mt-2 flex items-center gap-3 text-h2 font-semibold text-text-primary" role="status">
        <Icon name="spinner" className="h-5 w-5" />
        Opening your report
      </p>
    </div>
  );
}

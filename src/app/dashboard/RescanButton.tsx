"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

/** Runs a fresh scan of the same URL through the normal scan API, then opens the new report. */
export function RescanButton({ url, host }: { url: string; host: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function rescan() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error || "The scan didn't finish. Try again.");
      router.push(`/report/${data.id}`);
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button variant="secondary" onClick={rescan} loading={loading} aria-label={`Scan ${host} again`}>
        {loading ? "Scanning..." : "Scan again"}
      </Button>
      {error && (
        <p role="alert" className="max-w-[260px] text-xs text-status-fail sm:text-right">
          {error}
        </p>
      )}
    </div>
  );
}

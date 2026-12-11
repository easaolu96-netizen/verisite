"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { watchSite, type MonitorState } from "./actions";

export function WatchButton({ scanId, host }: { scanId: string; host: string }) {
  const [state, action, pending] = useActionState<MonitorState>(watchSite.bind(null, scanId), { error: null });
  return (
    <form action={action} className="flex flex-col items-stretch gap-1 sm:items-end">
      <Button type="submit" variant="secondary" loading={pending} aria-label={`Rescan ${host} every week`}>
        Watch weekly
      </Button>
      {state.error && (
        <p role="alert" className="max-w-[240px] text-small text-status-fail">
          {state.error}
        </p>
      )}
    </form>
  );
}

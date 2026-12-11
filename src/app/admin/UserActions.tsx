"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { deleteUser, setUserDisabled, type AdminActionState } from "./actions";

/** Disable/enable and delete for one account. Delete asks once more, because it can't be undone. */
export function UserActions({ userId, email, disabled, subscribed }: { userId: string; email: string; disabled: boolean; subscribed: boolean }) {
  const [toggleState, toggle, toggling] = useActionState<AdminActionState>(setUserDisabled.bind(null, userId, !disabled), { error: null });
  const [deleteState, remove, deleting] = useActionState<AdminActionState>(deleteUser.bind(null, userId), { error: null });
  const [confirming, setConfirming] = useState(false);
  const error = toggleState.error || deleteState.error;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <form action={toggle}>
          <Button type="submit" variant="secondary" loading={toggling} disabled={deleting} aria-label={`${disabled ? "Enable" : "Disable"} ${email}`}>
            {disabled ? "Enable" : "Disable"}
          </Button>
        </form>
        {!confirming ? (
          <Button type="button" variant="ghost" className="text-status-fail" onClick={() => setConfirming(true)} aria-label={`Delete ${email}`}>
            Delete
          </Button>
        ) : (
          <form action={remove} className="flex flex-wrap items-center gap-2">
            <Button type="submit" loading={deleting} className="bg-status-fail hover:bg-status-fail" aria-label={`Confirm deleting ${email}`}>
              Delete forever
            </Button>
            <Button type="button" variant="ghost" onClick={() => setConfirming(false)} disabled={deleting}>
              Cancel
            </Button>
          </form>
        )}
      </div>
      {confirming && (
        <p className="max-w-[320px] text-small text-text-secondary">
          Removes the login, plan and watched sites. Their reports stay reachable by link.
          {subscribed ? " Their Pro subscription is cancelled first, so they aren't charged again." : ""}
        </p>
      )}
      {error && (
        <p role="alert" className="max-w-[320px] text-small text-status-fail">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Toast } from "@/components/ui/Toast";

export function ShareButton() {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked (old browsers, http). Fall back to a prompt the user can copy from.
      window.prompt("Copy this link:", window.location.href);
    }
  }

  return (
    <>
      <Button variant="secondary" onClick={copy} className="no-print">
        <Icon name="link" />
        Share report
      </Button>
      <Toast show={copied}>Link copied</Toast>
    </>
  );
}

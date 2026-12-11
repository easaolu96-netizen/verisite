"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

export function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this:", text);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={`no-print inline-flex items-center gap-1 rounded-sm border border-border-default bg-bg-page px-2 py-1 text-xs font-semibold text-text-secondary hover:bg-bg-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-default ${className}`}
    >
      <Icon name={copied ? "check" : "copy"} className={`h-3 w-3 ${copied ? "text-status-pass" : ""}`} />
      {copied ? "Copied" : label}
    </button>
  );
}

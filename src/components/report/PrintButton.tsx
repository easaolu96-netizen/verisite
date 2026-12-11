"use client";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

/** "Download PDF" uses the browser's own Save as PDF, styled by the print rules in globals.css. No PDF library. */
export function PrintButton() {
  return (
    <Button
      variant="secondary"
      className="no-print"
      onClick={() => {
        // Folded sections would print folded, so open them all first.
        document.querySelectorAll("details").forEach((d) => (d.open = true));
        window.print();
      }}
    >
      <Icon name="download" />
      Download PDF
    </Button>
  );
}

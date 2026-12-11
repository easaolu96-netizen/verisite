import { describe, expect, it } from "vitest";
import { FREE_REPORT_HOURS, KEPT_REPORT_DAYS, deletesAt } from "@/lib/retention";

describe("report retention", () => {
  it("keeps free reports for 24 hours and paid or Pro reports for 30 days", () => {
    expect(FREE_REPORT_HOURS).toBe(24);
    expect(KEPT_REPORT_DAYS).toBe(30);
  });

  it("works out when a report will be deleted", () => {
    const created = "2026-12-10T08:00:00.000Z";
    expect(deletesAt(created, false).toISOString()).toBe("2026-12-11T08:00:00.000Z");
    expect(deletesAt(created, true).toISOString()).toBe("2027-01-09T08:00:00.000Z");
  });
});

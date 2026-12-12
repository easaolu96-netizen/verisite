import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { validProDays, validProPriceKobo, validProScansPerDay } from "@/lib/settings";

describe("Pro price the owner sets", () => {
  it("accepts whole naira from ₦1,000 to ₦1,000,000", () => {
    expect(validProPriceKobo(1_500_000)).toBe(true);
    expect(validProPriceKobo(100_000)).toBe(true);
    expect(validProPriceKobo(100_000_000)).toBe(true);
  });

  it("refuses anything that could make a broken or free checkout", () => {
    for (const v of [0, -100, 99_900, 100_000_100, 1_500_050, 1.5, NaN, "1500000", null, undefined]) {
      expect(validProPriceKobo(v)).toBe(false);
    }
  });
});

describe("Pro days and daily scans the owner sets", () => {
  it("accepts 1 to 365 days and 1 to 1,000 scans a day", () => {
    expect(validProDays(1)).toBe(true);
    expect(validProDays(365)).toBe(true);
    expect(validProScansPerDay(1)).toBe(true);
    expect(validProScansPerDay(1000)).toBe(true);
  });

  it("refuses zero, fractions, text and huge numbers", () => {
    for (const v of [0, 366, 2.5, "30", null]) expect(validProDays(v)).toBe(false);
    for (const v of [0, 1001, 1.5, "50", undefined]) expect(validProScansPerDay(v)).toBe(false);
  });
});

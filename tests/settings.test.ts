import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { validProPriceKobo } from "@/lib/settings";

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

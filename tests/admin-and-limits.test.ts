import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_PRO_SCANS_PER_DAY, FREE_SCANS_PER_MONTH, limitReachedMessage, scanLimitFor, secondsUntilReset, windowStart } from "@/lib/scan-limits";
import { isAdmin } from "@/lib/admin";
import { countByFilter, filterUsers, mergeAdminUsers, type ProfileRow } from "@/lib/admin-users";

const OWNER = "owner@example.com";
// Set before the describe blocks run: the users table below is built when the file loads.
process.env.ADMIN_EMAILS = OWNER;

beforeEach(() => {
  process.env.ADMIN_EMAILS = ` ${OWNER.toUpperCase()} , second@example.com`;
});
afterEach(() => {
  delete process.env.ADMIN_EMAILS;
});

describe("scan limits", () => {
  it("gives logged-out visitors and free accounts 1 scan a month", () => {
    expect(scanLimitFor("anon")).toEqual({ limit: 1, per: "month" });
    expect(scanLimitFor("free")).toEqual({ limit: 1, per: "month" });
    expect(FREE_SCANS_PER_MONTH).toBe(1);
  });

  it("gives Pro the daily allowance the owner sets", () => {
    expect(scanLimitFor("pro", 80)).toEqual({ limit: 80, per: "day" });
    expect(scanLimitFor("pro")).toEqual({ limit: DEFAULT_PRO_SCANS_PER_DAY, per: "day" });
  });

  it("puts no limit on the owner", () => {
    expect(scanLimitFor("admin")).toBeNull();
  });

  it("counts free scans per UTC calendar month and Pro scans per UTC day", () => {
    const now = new Date("2026-12-10T15:42:10Z");
    expect(windowStart("month", now)).toBe("2026-12-01T00:00:00.000Z");
    expect(windowStart("day", now)).toBe("2026-12-10T00:00:00.000Z");
    expect(windowStart("hour", now)).toBe("2026-12-10T15:00:00.000Z");
  });

  it("says when the limit resets, across the year end too", () => {
    expect(secondsUntilReset("month", new Date("2026-12-31T23:59:00Z"))).toBe(60);
    expect(secondsUntilReset("hour", new Date("2026-12-10T15:59:30Z"))).toBe(30);
    expect(secondsUntilReset("day", new Date("2026-12-31T23:59:30Z"))).toBe(30);
  });

  it("tells free users how to get more", () => {
    expect(limitReachedMessage("free")).toContain("Go Pro");
    expect(limitReachedMessage("free")).toContain("this month");
    expect(limitReachedMessage("free", 80)).toContain("80 scans a day");
    expect(limitReachedMessage("pro", 80)).toContain("all 80 scans for today");
    expect(limitReachedMessage("pro")).not.toContain("Go Pro");
  });
});

describe("isAdmin", () => {
  it("matches ADMIN_EMAILS ignoring case and spaces", () => {
    expect(isAdmin("Owner@Example.com")).toBe(true);
    expect(isAdmin("second@example.com")).toBe(true);
  });

  it("rejects everyone else, and everyone when the list is empty", () => {
    expect(isAdmin("someone@example.com")).toBe(false);
    expect(isAdmin("owner@example.com.evil.test")).toBe(false);
    expect(isAdmin(null)).toBe(false);
    process.env.ADMIN_EMAILS = "";
    expect(isAdmin(OWNER)).toBe(false);
  });
});

describe("admin users table", () => {
  const profile = (id: string, over: Partial<ProfileRow> = {}): ProfileRow => ({
    id,
    email: `${id}@example.com`,
    plan: "free",
    pro_until: null,
    disabled: false,
    last_login_at: null,
    last_seen_at: null,
    last_ip: null,
    paystack_subscription_code: null,
    ...over,
  });

  const users = mergeAdminUsers(
    [
      { id: "a", email: "a@example.com", created_at: "2026-12-01T00:00:00Z", last_sign_in_at: "2026-12-05T00:00:00Z" },
      { id: "b", email: "b@example.com", created_at: "2026-12-02T00:00:00Z", last_sign_in_at: "2026-12-09T00:00:00Z" },
      { id: "c", email: "c@example.com", created_at: "2026-12-03T00:00:00Z", last_sign_in_at: null },
      { id: "o", email: OWNER, created_at: "2026-11-01T00:00:00Z", last_sign_in_at: "2026-12-10T00:00:00Z" },
    ],
    [
      profile("a", { plan: "pro", pro_until: "2999-01-01T00:00:00Z", last_ip: "102.89.1.2", paystack_subscription_code: "SUB_1" }),
      profile("b", { disabled: true }),
      profile("c", { last_login_at: "2026-12-08T00:00:00Z" }),
    ],
    [{ user_id: "a", scans: "7", last_scan_at: "2026-12-06T00:00:00Z" }],
  );

  it("joins accounts, plans, IPs and scan counts", () => {
    const a = users.find((u) => u.id === "a")!;
    expect(a).toMatchObject({ plan: "pro", scans: 7, lastIp: "102.89.1.2", subscribed: true, disabled: false, admin: false });
    // Falls back to our own login record when Supabase has none.
    expect(users.find((u) => u.id === "c")!.lastLoginAt).toBe("2026-12-08T00:00:00Z");
    expect(users.find((u) => u.id === "o")!.admin).toBe(true);
  });

  it("lists the most recently active first", () => {
    expect(users.map((u) => u.id)).toEqual(["o", "b", "c", "a"]);
  });

  it("filters by plan and status, and searches email or IP", () => {
    expect(filterUsers(users, "pro", "").map((u) => u.id)).toEqual(["a"]);
    expect(filterUsers(users, "disabled", "").map((u) => u.id)).toEqual(["b"]);
    expect(filterUsers(users, "free", "").map((u) => u.id)).toEqual(["o", "c"]);
    expect(filterUsers(users, "all", "102.89").map((u) => u.id)).toEqual(["a"]);
    expect(countByFilter(users)).toEqual({ all: 4, free: 2, pro: 1, disabled: 1 });
  });
});

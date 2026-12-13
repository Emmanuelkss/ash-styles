import { describe, expect, it } from "vitest";
import { computeSlots } from "../src/services/availability.js";
import { computeDeposit } from "../src/services/pricing.js";
import { percentOf } from "../src/lib/money.js";

describe("deposit", () => {
  it("is a fixed amount ($10 policy)", () => {
    expect(computeDeposit(12000, { depositType: "FIXED", depositValue: 1000 })).toBe(1000);
  });
  it("never exceeds the total", () => {
    expect(computeDeposit(500, { depositType: "FIXED", depositValue: 1000 })).toBe(500);
  });
  it("can be a percentage", () => {
    expect(computeDeposit(15000, { depositType: "PERCENT", depositValue: 20 })).toBe(3000);
  });
  it("rounds percentages to the cent", () => {
    expect(percentOf(999, 15)).toBe(150);
  });
});

describe("slots", () => {
  const settings = { timezone: "America/Toronto", slotIntervalMinutes: 30, minNoticeHours: 2, maxAdvanceDays: 60, bufferMinutes: 0 };
  const now = new Date("2027-03-01T12:00:00Z"); // Monday 07:00 in Montréal
  const hours = { isOpen: true, openTime: "09:00", closeTime: "12:00" };

  it("fills the opening hours", () => {
    const slots = computeSlots({ date: "2027-03-02", durationMinutes: 60, hours, busy: [], now, settings });
    // 09:00 → 11:00 start times every 30 min
    expect(slots.map((s) => s.toISOString())).toEqual(["2027-03-02T14:00:00.000Z", "2027-03-02T14:30:00.000Z", "2027-03-02T15:00:00.000Z", "2027-03-02T15:30:00.000Z", "2027-03-02T16:00:00.000Z"]);
  });
  it("returns nothing on a closed day or in the past", () => {
    expect(computeSlots({ date: "2027-03-02", durationMinutes: 60, hours: { ...hours, isOpen: false }, busy: [], now, settings })).toEqual([]);
    expect(computeSlots({ date: "2027-02-27", durationMinutes: 60, hours, busy: [], now, settings })).toEqual([]);
  });
  it("respects the minimum notice", () => {
    const slots = computeSlots({ date: "2027-03-01", durationMinutes: 60, hours, busy: [], now, settings });
    expect(slots[0].toISOString()).toBe("2027-03-01T14:00:00.000Z"); // 09:00, 2 h after 07:00
    const late = computeSlots({ date: "2027-03-01", durationMinutes: 60, hours, busy: [], now: new Date("2027-03-01T13:30:00Z"), settings });
    expect(late[0].toISOString()).toBe("2027-03-01T15:30:00.000Z");
  });
  it("skips times that overlap a booking, including the buffer", () => {
    const busy = [{ start: new Date("2027-03-02T15:00:00Z"), end: new Date("2027-03-02T16:00:00Z") }];
    const slots = computeSlots({ date: "2027-03-02", durationMinutes: 60, hours, busy, now, settings: { ...settings, bufferMinutes: 15 } });
    expect(slots.map((s) => s.toISOString())).toEqual(["2027-03-02T16:00:00.000Z"]);
  });
  it("does not offer slots beyond the booking window", () => {
    expect(computeSlots({ date: "2027-06-01", durationMinutes: 60, hours, busy: [], now, settings })).toEqual([]);
  });
});

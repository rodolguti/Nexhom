import { describe, expect, it } from "vitest";
import { dueReminders, normalizeProperty, validateOwnerProperty, waLink } from "@/lib/nexhom/rules";

describe("NEXHOM rules", () => {
  it("builds a clean wa.me link", () => {
    expect(waLink("+57", "300 123-4567", "Hola")).toBe("https://wa.me/573001234567?text=Hola");
  });
  it("sale requires sale value only", () => {
    expect(validateOwnerProperty({ operation: "venta" })).toHaveLength(1);
    expect(validateOwnerProperty({ operation: "venta", saleValue: 1 })).toHaveLength(0);
  });
  it("rent requires rent value only", () => {
    expect(validateOwnerProperty({ operation: "arriendo", saleValue: 1 })).toHaveLength(1);
    expect(validateOwnerProperty({ operation: "arriendo", rentValue: 1 })).toHaveLength(0);
  });
  it("both requires both values", () => {
    expect(validateOwnerProperty({ operation: "ambos", saleValue: 1 })).toHaveLength(1);
  });
  it("drops values not applying to operation", () => {
    expect(normalizeProperty({ operation: "arriendo", saleValue: 5, rentValue: 2 }).saleValue).toBeUndefined();
  });
  it("reminders respect master switch and empty selection", () => {
    const at = new Date("2026-01-01T10:00:00Z");
    const now = new Date("2026-01-01T09:00:00Z");
    expect(dueReminders(at, now, [60], true)).toEqual([60]);
    expect(dueReminders(at, now, [60], false)).toEqual([]);
    expect(dueReminders(at, now, [], true)).toEqual([]);
  });
});

import { findDuplicate, isPlanActive, planDaysLeft } from "@/lib/nexhom/rules";
import { buildReport, DEFAULT_FILTERS } from "@/lib/nexhom/report";
import type { Contact } from "@/lib/nexhom/types";

const mk = (over: Partial<Contact>): Contact => ({
  id: "x", createdAt: "2026-01-01T00:00:00Z", updatedAt: "", countryCode: "57", phone: "3001112233",
  status: "activo", linkedOwnerIds: [], logs: [], ...over,
});

describe("NEXHOM update rules", () => {
  it("detects duplicates in any of the 3 phones", () => {
    const a = mk({ id: "a", altPhones: [{ countryCode: "57", phone: "3105556677" }] });
    expect(findDuplicate([a], "57", "310 555 6677")?.id).toBe("a");
    expect(findDuplicate([a], "57", "3105556677", "a")).toBeUndefined();
    expect(findDuplicate([a], "52", "3105556677")).toBeUndefined();
  });
  it("7-day trial: active then expired", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    const ends = new Date(start.getTime() + 7 * 86400000).toISOString();
    expect(planDaysLeft(ends, start)).toBe(7);
    expect(isPlanActive(ends, new Date("2026-01-07T23:00:00Z"))).toBe(true);
    expect(isPlanActive(ends, new Date("2026-01-08T00:00:01Z"))).toBe(false);
  });
  it("report: one row per owner property, filtered by purpose", () => {
    const owner = mk({ id: "o", clientType: 1, properties: [
      { id: "p1", operation: "venta", saleValue: 1, neighborhood: "Laureles" },
      { id: "p2", operation: "arriendo", rentValue: 1, neighborhood: "Belén" },
    ] });
    expect(buildReport([owner], DEFAULT_FILTERS)).toHaveLength(2);
    expect(buildReport([owner], { ...DEFAULT_FILTERS, operation: "arriendo" })).toHaveLength(1);
    expect(buildReport([owner], { ...DEFAULT_FILTERS, zone: "laureles" })[0]?.Barrio).toBe("Laureles");
  });
});

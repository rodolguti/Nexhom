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

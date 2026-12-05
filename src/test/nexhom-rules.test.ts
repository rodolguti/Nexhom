import { describe, expect, it } from "vitest";
import { canSaveQuickCapture, dueReminders, normalizeProperty, parseStoredContact, validateOwnerProperty, waLink } from "@/lib/nexhom/rules";
import { CLIENT_TYPES, CLIENT_TYPE_LABELS } from "@/lib/nexhom/types";

describe("NEXHOM rules", () => {
  it("builds a clean wa.me link", () => {
    expect(waLink("+57", "300 123-4567", "Hola")).toBe("https://wa.me/573001234567?text=Hola");
  });
  it("keeps property fields optional for sale", () => {
    expect(validateOwnerProperty({ operation: "venta" })).toHaveLength(0);
    expect(validateOwnerProperty({ operation: "venta", saleValue: 1 })).toHaveLength(0);
  });
  it("keeps property fields optional for rent", () => {
    expect(validateOwnerProperty({ operation: "arriendo", saleValue: 1 })).toHaveLength(0);
    expect(validateOwnerProperty({ operation: "arriendo", rentValue: 1 })).toHaveLength(0);
  });
  it("keeps both property values optional", () => {
    expect(validateOwnerProperty({ operation: "ambos", saleValue: 1 })).toHaveLength(0);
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

  it("offers the five required client types with the requested labels", () => {
    expect(CLIENT_TYPES.map((type) => CLIENT_TYPE_LABELS[type])).toEqual([
      "Vende inmueble", "Arrienda inmueble", "Vende/Arrienda inmueble",
      "Interesado en inmueble publicado", "Buscando inmueble",
    ]);
  });

  it("requires type and valid phone; type 4 needs an interest property or a note", () => {
    expect(canSaveQuickCapture({ phone: "3001234567", note: "", linkedPropertyIds: [] })).toBe(false);
    expect(canSaveQuickCapture({ clientType: 1, phone: "3001234567", note: "", linkedPropertyIds: [] })).toBe(true);
    expect(canSaveQuickCapture({ clientType: 4, phone: "3001234567", note: "", linkedPropertyIds: [] })).toBe(false);
    expect(canSaveQuickCapture({ clientType: 4, phone: "3001234567", note: "Apto en Laureles", linkedPropertyIds: [] })).toBe(true);
    expect(canSaveQuickCapture({ clientType: 4, phone: "3001234567", note: "", linkedPropertyIds: ["p1", "p2"] })).toBe(true);
  });

  it("maps old interested and searching types, and flags ambiguous old owners", () => {
    const base = { id: "legacy", createdAt: "2026-01-01", updatedAt: "2026-01-01", countryCode: "57", phone: "3001234567", status: "activo", linkedOwnerIds: [], logs: [] };
    expect(parseStoredContact({ ...base, clientType: 2 })?.clientType).toBe(4);
    expect(parseStoredContact({ ...base, clientType: 3 })?.clientType).toBe(5);
    expect(parseStoredContact({ ...base, clientType: 1 })?.needsClientTypeReview).toBe(true);
    expect(parseStoredContact({ ...base, clientType: 1, properties: [{ id: "p1", operation: "arriendo", rentValue: 1 }] })?.clientType).toBe(2);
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

  it("report: shows the properties related to an interested client", () => {
    const owner = mk({ id: "owner", clientType: 1, properties: [{ id: "p1", operation: "venta", neighborhood: "Laureles", saleValue: 1 }] });
    const interested = mk({ id: "interested", clientType: 4, linkedOwnerIds: ["owner"], linkedPropertyIds: ["p1"] });
    const rows = buildReport([owner, interested], { ...DEFAULT_FILTERS, type: 4, zone: "Laureles" });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.Barrio).toBe("Laureles");
    expect(rows[0]?.["Tipo de Cliente"]).toBe("Interesado en inmueble publicado");
  });
});

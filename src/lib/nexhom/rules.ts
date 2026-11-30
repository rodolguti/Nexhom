import type { Contact, Property } from "./types";

export function cleanDigits(s: string): string {
  return s.replace(/\D/g, "");
}

export function waLink(countryCode: string, phone: string, text?: string): string {
  const num = cleanDigits(countryCode) + cleanDigits(phone);
  const base = `https://wa.me/${num}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function telLink(countryCode: string, phone: string): string {
  return `tel:+${cleanDigits(countryCode)}${cleanDigits(phone)}`;
}

export function needsSaleValue(p: Pick<Property, "operation">): boolean {
  return p.operation === "venta" || p.operation === "ambos";
}
export function needsRentValue(p: Pick<Property, "operation">): boolean {
  return p.operation === "arriendo" || p.operation === "ambos";
}

/** Owner (type 1): every field optional except the money values the operation requires. */
export function validateOwnerProperty(p: Property): string[] {
  const errors: string[] = [];
  if (needsSaleValue(p) && !(p.saleValue && p.saleValue > 0))
    errors.push("El valor estimado del inmueble es obligatorio para venta.");
  if (needsRentValue(p) && !(p.rentValue && p.rentValue > 0))
    errors.push("El valor del arriendo es obligatorio para arriendo.");
  return errors;
}

/** Drops values that don't apply to the chosen operation. */
export function normalizeProperty(p: Property): Property {
  const out: Property = { ...p };
  if (!needsSaleValue(p)) delete out.saleValue;
  if (!needsRentValue(p)) delete out.rentValue;
  return out;
}

export function nextAction(c: Contact): { at: string; detail: string } | undefined {
  const latest = c.logs[0];
  if (latest?.nextAt) return { at: latest.nextAt, detail: latest.nextDetail ?? "" };
  return undefined;
}

/** Which reminder offsets (minutes) are due now and not yet fired. */
export function dueReminders(
  at: Date,
  now: Date,
  offsets: number[],
  enabled: boolean,
  windowMin = 10,
): number[] {
  if (!enabled) return [];
  return offsets.filter((m) => {
    const fire = at.getTime() - m * 60_000;
    return now.getTime() >= fire && now.getTime() < fire + windowMin * 60_000;
  });
}

export function formatCOP(n: number | undefined): string {
  if (n === undefined) return "—";
  return "$ " + new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(n);
}

export function displayPhone(countryCode: string, phone: string): string {
  return `+${countryCode} ${cleanDigits(phone).replace(/(\d{3})(\d{3})(\d+)/, "$1 $2 $3")}`;
}

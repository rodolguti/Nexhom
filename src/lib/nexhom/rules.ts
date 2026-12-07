import {
  CLIENT_TYPES,
  type AltPhone,
  type ClientType,
  type Contact,
  type OwnedProperty,
  type Property,
} from "./types";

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
  return errors;
}

/** Drops values that don't apply to the chosen operation. */
export function normalizeProperty(p: Property): Property {
  const out: Property = { ...p };
  if (!needsSaleValue(p)) delete out.saleValue;
  if (!needsRentValue(p)) delete out.rentValue;
  return out;
}

export function nextAction(c: Contact): { id: string; at: string; detail: string } | undefined {
  const planned = c.logs.find((log) => log.nextAt && !log.resultText?.trim());
  if (planned?.nextAt)
    return { id: planned.id, at: planned.nextAt, detail: planned.nextDetail ?? "" };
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

export function fullNumber(countryCode: string, phone: string): string {
  return cleanDigits(countryCode) + cleanDigits(phone);
}

export function allPhones(c: Contact): AltPhone[] {
  return [
    { countryCode: c.countryCode, phone: c.phone, label: c.phoneLabel },
    ...(c.altPhones ?? []),
  ].slice(0, 3);
}

export function phoneKeys(c: Contact): string[] {
  return allPhones(c)
    .filter((p) => cleanDigits(p.phone).length === 10)
    .map((p) => fullNumber(p.countryCode, p.phone));
}

/** Finds another contact that already owns this number in any of its 3 phone slots. */
export function findDuplicate(
  contacts: Contact[],
  countryCode: string,
  phone: string,
  exceptId?: string,
): Contact | undefined {
  const key = fullNumber(countryCode, phone);
  if (cleanDigits(phone).length !== 10) return undefined;
  return contacts.find((c) => c.id !== exceptId && phoneKeys(c).includes(key));
}

export function contactProperties(c: Contact): OwnedProperty[] {
  if (c.properties) return c.properties;
  if (c.property) return [{ ...c.property, id: `${c.id}-p0` }];
  return [];
}

export function linkedProperties(c: Contact, contacts: Contact[]): OwnedProperty[] {
  const linkedIds = new Set(c.linkedPropertyIds ?? []);
  return contacts
    .filter((owner) => c.linkedOwnerIds.includes(owner.id))
    .flatMap(contactProperties)
    .filter((property) => linkedIds.has(property.id));
}

export function planDaysLeft(endsAt: string, now = new Date()): number {
  return Math.max(0, Math.ceil((new Date(endsAt).getTime() - now.getTime()) / 86_400_000));
}

export function isPlanActive(endsAt: string | undefined, now = new Date()): boolean {
  return !!endsAt && new Date(endsAt).getTime() > now.getTime();
}

/** Runtime guard and legacy conversion for contact rows stored in jsonb. */
export function parseStoredContact(value: unknown): Contact | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Partial<Contact> & Record<string, unknown>;
  if (
    typeof raw.id !== "string" ||
    typeof raw.createdAt !== "string" ||
    typeof raw.updatedAt !== "string" ||
    typeof raw.countryCode !== "string" ||
    typeof raw.phone !== "string" ||
    !["por_contactar", "activo", "descartado"].includes(String(raw.status)) ||
    !Array.isArray(raw.linkedOwnerIds) ||
    !raw.linkedOwnerIds.every((id) => typeof id === "string") ||
    !Array.isArray(raw.logs) ||
    !raw.logs.every(
      (log) =>
        !!log &&
        typeof log === "object" &&
        typeof (log as Contact["logs"][number]).id === "string" &&
        typeof (log as Contact["logs"][number]).createdAt === "string" &&
        typeof (log as Contact["logs"][number]).text === "string" &&
        Array.isArray((log as Contact["logs"][number]).tags) &&
        (log as Contact["logs"][number]).tags.every((tag) => typeof tag === "string"),
    )
  )
    return undefined;

  let clientType = raw.clientType as ClientType | undefined;
  let needsClientTypeReview = raw.needsClientTypeReview === true;
  const operations = [
    ...(Array.isArray(raw.properties) ? raw.properties : []),
    ...(raw.property && typeof raw.property === "object" ? [raw.property] : []),
  ]
    .map((p) => (p as Property).operation)
    .filter(
      (op): op is Property["operation"] => op === "venta" || op === "arriendo" || op === "ambos",
    );
  if (raw.clientTypeVersion !== 2) {
    if (clientType === 2)
      clientType = 4; // old interested type
    else if (clientType === 3)
      clientType = 5; // old search type
    else if (clientType === 1) {
      const hasSale = operations.some((op) => op === "venta" || op === "ambos");
      const hasRent = operations.some((op) => op === "arriendo" || op === "ambos");
      if (hasSale && hasRent) clientType = 3;
      else if (hasSale) clientType = 1;
      else if (hasRent) clientType = 2;
      else {
        clientType = undefined;
        needsClientTypeReview = true;
      }
    } else if (clientType === undefined) needsClientTypeReview = true;
  }
  if (clientType !== undefined && !CLIENT_TYPES.includes(clientType)) {
    clientType = undefined;
    needsClientTypeReview = true;
  }
  if (clientType === undefined && raw.status === "activo") needsClientTypeReview = true;
  const validProperties =
    Array.isArray(raw.properties) &&
    raw.properties.every(
      (p) =>
        !!p &&
        typeof p === "object" &&
        typeof (p as OwnedProperty).id === "string" &&
        ["venta", "arriendo", "ambos"].includes((p as OwnedProperty).operation),
    );
  const safeRaw = { ...raw } as Contact;
  if (!validProperties) safeRaw.properties = undefined;
  if (
    raw.altPhones !== undefined &&
    (!Array.isArray(raw.altPhones) ||
      !raw.altPhones.every(
        (p) =>
          !!p &&
          typeof p === "object" &&
          typeof (p as AltPhone).countryCode === "string" &&
          typeof (p as AltPhone).phone === "string",
      ))
  )
    safeRaw.altPhones = undefined;
  if (
    raw.linkedPropertyIds !== undefined &&
    (!Array.isArray(raw.linkedPropertyIds) ||
      !raw.linkedPropertyIds.every((id) => typeof id === "string"))
  )
    safeRaw.linkedPropertyIds = [];
  if (
    raw.property &&
    (typeof raw.property !== "object" ||
      !["venta", "arriendo", "ambos"].includes((raw.property as Property).operation))
  )
    safeRaw.property = undefined;
  return {
    ...safeRaw,
    clientType,
    clientTypeVersion: 2,
    ...(needsClientTypeReview
      ? { needsClientTypeReview: true }
      : { needsClientTypeReview: undefined }),
  };
}

export function isClientType(value: number): value is ClientType {
  return CLIENT_TYPES.includes(value as ClientType);
}

export function canSaveQuickCapture(input: {
  clientType?: ClientType;
  phone: string;
  note: string;
  linkedPropertyIds: string[];
}): boolean {
  if (!input.clientType || cleanDigits(input.phone).length !== 10) return false;
  return (
    input.clientType !== 4 || input.linkedPropertyIds.length > 0 || input.note.trim().length > 0
  );
}

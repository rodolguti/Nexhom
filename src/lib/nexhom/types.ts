export type ContactStatus = "por_contactar" | "activo" | "descartado";
export type ClientType = 1 | 2 | 3 | 4 | 5;
export type Operation = "venta" | "arriendo" | "ambos";

export interface Property {
  operation: Operation;
  saleValue?: number | undefined;
  rentValue?: number | undefined;
  neighborhood?: string | undefined;
  address?: string | undefined;
  area?: number | undefined;
  rooms?: number | undefined;
  baths?: number | undefined;
  parking?: number | undefined;
  adminFee?: number | undefined;
  yearsBuilt?: number | undefined;
  notes?: string | undefined;
  city?: string | undefined;
  cityCode?: string | undefined;
  department?: string | undefined;
  complexName?: string | undefined;
  duplex?: boolean | undefined;
  serviceRoom?: boolean | undefined;
  closets?: number | undefined;
  study?: boolean | undefined;
  jacuzzi?: boolean | undefined;
  sauna?: boolean | undefined;
  livingDining?: boolean | undefined;
  auxiliaryDining?: boolean | undefined;
  americanKitchen?: boolean | undefined;
  laundryArea?: boolean | undefined;
  fireplace?: boolean | undefined;
  bar?: boolean | undefined;
  balcony?: boolean | undefined;
  terrace?: boolean | undefined;
  gasStove?: boolean | undefined;
  gasHeater?: boolean | undefined;
  garden?: boolean | undefined;
  entranceHall?: boolean | undefined;
  bedroomHall?: boolean | undefined;
  intercom?: boolean | undefined;
  lighting?: boolean | undefined;
  parkingServitude?: boolean | undefined;
  storage?: boolean | undefined;
  adminIncluded?: boolean | undefined;
  sectorAccessRoads?: boolean | undefined;
  sectorShoppingCenters?: boolean | undefined;
  sectorSupermarkets?: boolean | undefined;
  sectorPublicTransport?: boolean | undefined;
  sectorParks?: boolean | undefined;
  sectorSchools?: boolean | undefined;
  sectorHospitals?: boolean | undefined;
}

export interface OwnedProperty extends Property {
  id: string;
}

export interface AltPhone {
  countryCode: string;
  phone: string;
  label?: string | undefined;
}

export interface LogEntry {
  id: string;
  createdAt: string; // ISO
  performedAt?: string | undefined; // ISO date/time of the recorded management
  tags: string[];
  text: string;
  nextAt?: string | undefined; // ISO
  nextDetail?: string | undefined;
  resultText?: string | undefined;
  resultAt?: string | undefined;
}

export interface Contact {
  id: string;
  createdAt: string;
  updatedAt: string;
  countryCode: string; // digits only, e.g. "57"
  phone: string; // as typed
  note?: string | undefined;
  name?: string | undefined;
  status: ContactStatus;
  clientType?: ClientType | undefined;
  /** Version 2 distinguishes owners by sale/rent purpose. */
  clientTypeVersion?: 2 | undefined;
  needsClientTypeReview?: boolean | undefined;
  discardReason?: string | undefined;
  phoneLabel?: string | undefined;
  altPhones?: AltPhone[] | undefined; // up to 2 extra
  /** @deprecated legacy single property; read via contactProperties() */
  property?: Property | undefined;
  properties?: OwnedProperty[] | undefined;
  linkedOwnerIds: string[];
  linkedPropertyIds?: string[] | undefined;
  logs: LogEntry[];
  isDemo?: boolean | undefined;
  isRestricted?: boolean | undefined;
}

export interface Settings {
  remindersOn: boolean;
  offsets: number[]; // minutes before
  defaultCountry: string;
  waTemplatePorContactar: string;
  waTemplateActivo: string;
  theme: "light" | "dark";
}

export interface Account {
  userId: string;
  email: string;
  fullName: string;
  whatsapp: string;
  planStatus: string; // trial | pro
  plan?: string | null;
  planEndsAt: string; // ISO
  trialStartedAt?: string | null;
  trialEndsAt?: string | null;
  firstChargeAt?: string | null;
  paidUntil?: string | null;
  isAdmin: boolean;
  paymentUrl: string;
  salesWhatsapp: string;
}

export interface AppState {
  contacts: Contact[];
  settings: Settings;
  account: Account | null;
  ready: boolean;
  loadError?: string | undefined;
}

export const PHONE_LABELS = ["Personal", "Oficina", "Pareja/Socio", "Otro"];

export const REMINDER_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 480, label: "8 horas antes" },
  { minutes: 240, label: "4 horas antes" },
  { minutes: 120, label: "2 horas antes" },
  { minutes: 60, label: "1 hora antes" },
  { minutes: 15, label: "15 minutos antes" },
  { minutes: 0, label: "Justo a la hora exacta" },
];

export const CLIENT_TYPE_LABELS: Record<ClientType, string> = {
  1: "Vende inmueble",
  2: "Arrienda inmueble",
  3: "Vende/Arrienda inmueble",
  4: "Interesado en inmueble publicado",
  5: "Buscando inmueble",
};

export const CLIENT_TYPES: ClientType[] = [1, 2, 3, 4, 5];
export const OWNER_CLIENT_TYPES: ClientType[] = [1, 2, 3];

export const STATUS_LABELS: Record<ContactStatus, string> = {
  por_contactar: "Por contactar",
  activo: "Cliente activo",
  descartado: "Descartado",
};

export const OPERATION_LABELS: Record<Operation, string> = {
  venta: "Venta",
  arriendo: "Arriendo",
  ambos: "Venta y arriendo",
};

export const DISCARD_REASONS = [
  "No contesta",
  "Ya cerró negocio",
  "Fuera de presupuesto",
  "Número equivocado",
];

export const LOG_TAGS = [
  "Llamada realizada",
  "Mensaje WhatsApp",
  "Visita al inmueble",
  "Envío de opciones",
  "No contestó",
];

export const COUNTRY_CODES = [
  { code: "57", label: "🇨🇴 +57" },
  { code: "52", label: "🇲🇽 +52" },
  { code: "51", label: "🇵🇪 +51" },
  { code: "56", label: "🇨🇱 +56" },
  { code: "54", label: "🇦🇷 +54" },
  { code: "593", label: "🇪🇨 +593" },
  { code: "58", label: "🇻🇪 +58" },
  { code: "507", label: "🇵🇦 +507" },
  { code: "1", label: "🇺🇸 +1" },
  { code: "34", label: "🇪🇸 +34" },
];

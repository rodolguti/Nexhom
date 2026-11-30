export type ContactStatus = "por_contactar" | "activo" | "descartado";
export type ClientType = 1 | 2 | 3;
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
}

export interface LogEntry {
  id: string;
  createdAt: string; // ISO
  tags: string[];
  text: string;
  nextAt?: string | undefined; // ISO
  nextDetail?: string | undefined;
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
  discardReason?: string | undefined;
  property?: Property | undefined;
  linkedOwnerIds: string[];
  logs: LogEntry[];
  isDemo?: boolean | undefined;
}

export interface Settings {
  remindersOn: boolean;
  offsets: number[]; // minutes before
  defaultCountry: string;
  waTemplatePorContactar: string;
  waTemplateActivo: string;
}

export interface AppState {
  contacts: Contact[];
  settings: Settings;
}

export const REMINDER_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 480, label: "8 horas antes" },
  { minutes: 240, label: "4 horas antes" },
  { minutes: 120, label: "2 horas antes" },
  { minutes: 60, label: "1 hora antes" },
  { minutes: 15, label: "15 minutos antes" },
  { minutes: 0, label: "Justo a la hora exacta" },
];

export const CLIENT_TYPE_LABELS: Record<ClientType, string> = {
  1: "Propietario vende/arrienda",
  2: "Interesado en inmueble publicado",
  3: "Buscando inmueble",
};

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

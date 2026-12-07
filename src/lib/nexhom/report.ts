import type { ClientType, Contact, ContactStatus, Operation } from "./types";
import { CLIENT_TYPE_LABELS, OPERATION_LABELS, STATUS_LABELS } from "./types";
import { allPhones, contactProperties, displayPhone, linkedProperties, nextAction } from "./rules";

export interface ReportFilters {
  type: ClientType | "todos";
  operation: Operation | "todos";
  zone: string;
  dateField: "creacion" | "proxima";
  from: string; // yyyy-mm-dd or ""
  to: string;
  status: ContactStatus | "todos";
}

export const DEFAULT_FILTERS: ReportFilters = {
  type: "todos",
  operation: "todos",
  zone: "",
  dateField: "creacion",
  from: "",
  to: "",
  status: "todos",
};

export const REPORT_STATUS_LABELS: Record<ContactStatus, string> = {
  activo: "Activo",
  por_contactar: "En seguimiento",
  descartado: "Descartado",
};

export interface ReportRow {
  contactId: string;
  "Nombre del Cliente": string;
  "Tipo de Cliente": string;
  Estado: string;
  "Teléfono 1": string;
  "Teléfono 2": string;
  "Teléfono 3": string;
  "Dirección Inmueble": string;
  Barrio: string;
  Propósito: string;
  Habitaciones: number | "";
  Baños: number | "";
  Parqueaderos: number | "";
  "Área m²": number | "";
  "Valor Venta": number | "";
  "Valor Arriendo": number | "";
  "Última Gestión": string;
  "Fecha Próxima Gestión": string;
  "Compromiso Siguiente": string;
  Ciudad: string;
  "Nombre del conjunto": string;
  Dúplex: string;
  "Cuarto de servicio": string;
  Closets: number | "";
  Estudio: string;
  Jacuzzi: string;
  Sauna: string;
  "Sala-comedor": string;
  "Comedor auxiliar": string;
  "Cocina americana": string;
  "Zona de lavandería": string;
  Chimenea: string;
  Bar: string;
  Balcón: string;
  Terraza: string;
  "Estufa a gas": string;
  "Calentador a gas": string;
  Jardín: string;
  "Hall de entrada": string;
  "Hall de habitaciones": string;
  Citófono: string;
  Iluminación: string;
  "Parqueadero con servidumbre": string;
  "Bodega / depósito": string;
  "Arriendo incluye administración": string;
  "Valor administración": number | "";
  "Vías de acceso": string;
  "Centros comerciales": string;
  Supermercados: string;
  "Transporte público": string;
  Parques: string;
  Colegios: string;
  Hospitales: string;
  "Notas del inmueble": string;
  "Historial de gestiones": string;
}

export const REPORT_FIELD_LABELS: (keyof Omit<ReportRow, "contactId">)[] = [
  "Nombre del Cliente",
  "Tipo de Cliente",
  "Estado",
  "Teléfono 1",
  "Teléfono 2",
  "Teléfono 3",
  "Ciudad",
  "Barrio",
  "Nombre del conjunto",
  "Dirección Inmueble",
  "Propósito",
  "Dúplex",
  "Cuarto de servicio",
  "Habitaciones",
  "Closets",
  "Baños",
  "Estudio",
  "Jacuzzi",
  "Sauna",
  "Sala-comedor",
  "Comedor auxiliar",
  "Cocina americana",
  "Zona de lavandería",
  "Chimenea",
  "Bar",
  "Balcón",
  "Terraza",
  "Estufa a gas",
  "Calentador a gas",
  "Jardín",
  "Hall de entrada",
  "Hall de habitaciones",
  "Citófono",
  "Iluminación",
  "Parqueaderos",
  "Parqueadero con servidumbre",
  "Bodega / depósito",
  "Vías de acceso",
  "Centros comerciales",
  "Supermercados",
  "Transporte público",
  "Parques",
  "Colegios",
  "Hospitales",
  "Área m²",
  "Valor Venta",
  "Valor Arriendo",
  "Arriendo incluye administración",
  "Valor administración",
  "Última Gestión",
  "Historial de gestiones",
  "Fecha Próxima Gestión",
  "Compromiso Siguiente",
  "Notas del inmueble",
];

function inRange(iso: string | undefined, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (!iso) return false;
  const t = new Date(iso).getTime();
  if (from && t < new Date(`${from}T00:00:00`).getTime()) return false;
  if (to && t > new Date(`${to}T23:59:59`).getTime()) return false;
  return true;
}

/** One row per property for owners (filtered by purpose/zone), one row per contact otherwise. */
export function buildReport(contacts: Contact[], f: ReportFilters): ReportRow[] {
  const zone = f.zone.trim().toLowerCase();
  const rows: ReportRow[] = [];
  for (const c of contacts) {
    if (f.type !== "todos" && c.clientType !== f.type) continue;
    if (f.status !== "todos" && c.status !== f.status) continue;
    const na = nextAction(c);
    const dateIso = f.dateField === "creacion" ? c.createdAt : na?.at;
    if (!inRange(dateIso, f.from, f.to)) continue;

    let props = contactProperties(c);
    if (props.length === 0 && (c.clientType === 4 || c.clientType === 5))
      props = linkedProperties(c, contacts);
    if (f.operation !== "todos") props = props.filter((p) => p.operation === f.operation);
    if (zone)
      props = props.filter((p) =>
        `${p.neighborhood ?? ""} ${p.address ?? ""}`.toLowerCase().includes(zone),
      );
    const needsProp = f.operation !== "todos" || zone !== "";
    if (needsProp && props.length === 0) continue;

    const phones = allPhones(c).map(
      (p) => displayPhone(p.countryCode, p.phone) + (p.label ? ` (${p.label})` : ""),
    );
    const last = c.logs[0];
    const base = {
      contactId: c.id,
      "Nombre del Cliente": c.name ?? "",
      "Tipo de Cliente": c.clientType ? CLIENT_TYPE_LABELS[c.clientType] : STATUS_LABELS[c.status],
      Estado: REPORT_STATUS_LABELS[c.status],
      "Teléfono 1": phones[0] ?? "",
      "Teléfono 2": phones[1] ?? "",
      "Teléfono 3": phones[2] ?? "",
      "Última Gestión": last
        ? `${new Date(last.createdAt).toLocaleDateString("es-CO")} · ${[last.tags.join(", "), last.text].filter(Boolean).join(" — ")}`
        : "",
      "Fecha Próxima Gestión": na ? new Date(na.at).toLocaleString("es-CO") : "",
      "Compromiso Siguiente": na?.detail ?? "",
      "Historial de gestiones": c.logs
        .map((l) =>
          `${new Date(l.performedAt ?? l.createdAt).toLocaleString("es-CO")} ${l.tags.join(", ")} ${l.text}${l.nextAt ? ` · Próxima: ${new Date(l.nextAt).toLocaleString("es-CO")} ${l.nextDetail ?? ""}` : ""}`.trim(),
        )
        .join(" | "),
    };
    const empty = {
      Ciudad: "",
      "Nombre del conjunto": "",
      "Dirección Inmueble": "",
      Barrio: "",
      Propósito: "",
      Dúplex: "",
      "Cuarto de servicio": "",
      Habitaciones: "",
      Closets: "",
      Baños: "",
      Estudio: "",
      Jacuzzi: "",
      Sauna: "",
      "Sala-comedor": "",
      "Comedor auxiliar": "",
      "Cocina americana": "",
      "Zona de lavandería": "",
      Chimenea: "",
      Bar: "",
      Balcón: "",
      Terraza: "",
      "Estufa a gas": "",
      "Calentador a gas": "",
      Jardín: "",
      "Hall de entrada": "",
      "Hall de habitaciones": "",
      Citófono: "",
      Iluminación: "",
      Parqueaderos: "",
      "Parqueadero con servidumbre": "",
      "Bodega / depósito": "",
      "Vías de acceso": "",
      "Centros comerciales": "",
      Supermercados: "",
      "Transporte público": "",
      Parques: "",
      Colegios: "",
      Hospitales: "",
      "Área m²": "",
      "Valor Venta": "",
      "Valor Arriendo": "",
      "Arriendo incluye administración": "",
      "Valor administración": "",
      "Notas del inmueble": "",
    } as const;
    if (props.length === 0) rows.push({ ...base, ...empty });
    for (const p of props) {
      rows.push({
        ...base,
        "Dirección Inmueble": p.address ?? "",
        Ciudad: p.city ?? "",
        "Nombre del conjunto": p.complexName ?? "",
        Dúplex: p.duplex === undefined ? "" : p.duplex ? "Sí" : "No",
        Barrio: p.neighborhood ?? "",
        Propósito: OPERATION_LABELS[p.operation],
        Habitaciones: p.rooms ?? "",
        Baños: p.baths ?? "",
        Parqueaderos: p.parking ?? "",
        "Área m²": p.area ?? "",
        "Valor Venta": p.saleValue ?? "",
        "Valor Arriendo": p.rentValue ?? "",
        "Cuarto de servicio": p.serviceRoom === undefined ? "" : p.serviceRoom ? "Sí" : "No",
        "Sala-comedor": p.livingDining === undefined ? "" : p.livingDining ? "Sí" : "No",
        "Parqueadero con servidumbre":
          p.parkingServitude === undefined ? "" : p.parkingServitude ? "Sí" : "No",
        "Bodega / depósito": p.storage === undefined ? "" : p.storage ? "Sí" : "No",
        Closets: p.closets ?? "",
        Estudio: p.study === undefined ? "" : p.study ? "Sí" : "No",
        Jacuzzi: p.jacuzzi === undefined ? "" : p.jacuzzi ? "Sí" : "No",
        Sauna: p.sauna === undefined ? "" : p.sauna ? "Sí" : "No",
        "Comedor auxiliar": p.auxiliaryDining === undefined ? "" : p.auxiliaryDining ? "Sí" : "No",
        "Cocina americana": p.americanKitchen === undefined ? "" : p.americanKitchen ? "Sí" : "No",
        "Zona de lavandería": p.laundryArea === undefined ? "" : p.laundryArea ? "Sí" : "No",
        Chimenea: p.fireplace === undefined ? "" : p.fireplace ? "Sí" : "No",
        Bar: p.bar === undefined ? "" : p.bar ? "Sí" : "No",
        Balcón: p.balcony === undefined ? "" : p.balcony ? "Sí" : "No",
        Terraza: p.terrace === undefined ? "" : p.terrace ? "Sí" : "No",
        "Estufa a gas": p.gasStove === undefined ? "" : p.gasStove ? "Sí" : "No",
        "Calentador a gas": p.gasHeater === undefined ? "" : p.gasHeater ? "Sí" : "No",
        Jardín: p.garden === undefined ? "" : p.garden ? "Sí" : "No",
        "Hall de entrada": p.entranceHall === undefined ? "" : p.entranceHall ? "Sí" : "No",
        "Hall de habitaciones": p.bedroomHall === undefined ? "" : p.bedroomHall ? "Sí" : "No",
        Citófono: p.intercom === undefined ? "" : p.intercom ? "Sí" : "No",
        Iluminación: p.lighting === undefined ? "" : p.lighting ? "Sí" : "No",
        "Vías de acceso":
          p.sectorAccessRoads === undefined ? "" : p.sectorAccessRoads ? "Sí" : "No",
        "Centros comerciales":
          p.sectorShoppingCenters === undefined ? "" : p.sectorShoppingCenters ? "Sí" : "No",
        Supermercados: p.sectorSupermarkets === undefined ? "" : p.sectorSupermarkets ? "Sí" : "No",
        "Transporte público":
          p.sectorPublicTransport === undefined ? "" : p.sectorPublicTransport ? "Sí" : "No",
        Parques: p.sectorParks === undefined ? "" : p.sectorParks ? "Sí" : "No",
        Colegios: p.sectorSchools === undefined ? "" : p.sectorSchools ? "Sí" : "No",
        Hospitales: p.sectorHospitals === undefined ? "" : p.sectorHospitals ? "Sí" : "No",
        "Arriendo incluye administración":
          p.adminIncluded === undefined ? "" : p.adminIncluded ? "Sí" : "No",
        "Valor administración": p.adminFee ?? "",
        "Notas del inmueble": p.notes ?? "",
      });
    }
  }
  return rows;
}

export function reportSummary(rows: ReportRow[], f: ReportFilters): string {
  const clients = new Set(rows.map((r) => r.contactId)).size;
  const byType = new Map<string, number>();
  rows.forEach((r) =>
    byType.set(r["Tipo de Cliente"], (byType.get(r["Tipo de Cliente"]) ?? 0) + 1),
  );
  const pending = rows.filter((r) => r["Fecha Próxima Gestión"]).length;
  const lines = [
    `Reporte Comercial NEXHOM — ${new Date().toLocaleDateString("es-CO")}`,
    `Clientes: ${clients} · Registros: ${rows.length}`,
    ...[...byType].map(([k, v]) => `• ${k}: ${v}`),
    `Con próxima gestión programada: ${pending}`,
  ];
  const filt = [
    f.type !== "todos" && CLIENT_TYPE_LABELS[f.type],
    f.operation !== "todos" && OPERATION_LABELS[f.operation],
    f.zone && `Zona: ${f.zone}`,
    f.status !== "todos" && REPORT_STATUS_LABELS[f.status],
    (f.from || f.to) &&
      `${f.dateField === "creacion" ? "Creación" : "Próxima gestión"} ${f.from || "…"} a ${f.to || "…"}`,
  ].filter(Boolean);
  if (filt.length) lines.push(`Filtros: ${filt.join(" · ")}`);
  return lines.join("\n");
}

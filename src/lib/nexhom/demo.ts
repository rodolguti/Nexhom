import type { Contact } from "./types";

function at(daysFromToday: number, h: number, m = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export function buildDemoContacts(): Contact[] {
  const created = new Date().toISOString();
  const base = { createdAt: created, updatedAt: created, countryCode: "57", isDemo: true, clientTypeVersion: 2 as const, linkedOwnerIds: [] as string[] };
  const o1 = "demo-owner-1";
  const o2 = "demo-owner-2";
  return [
    {
      ...base, id: o1, phone: "3104567890", phoneLabel: "Personal", altPhones: [{ countryCode: "57", phone: "6044441122", label: "Oficina" }], name: "Marta Restrepo", status: "activo", clientType: 3,
      properties: [{ id: "demo-owner-1-p1", operation: "venta", saleValue: 520000000, neighborhood: "Laureles", address: "Cra 76 #33-21, Medellín", area: 98, rooms: 3, baths: 2, parking: 1, adminFee: 380000, yearsBuilt: 8 }, { id: "demo-owner-1-p2", operation: "arriendo", rentValue: 1800000, neighborhood: "Belén", rooms: 2, baths: 1 }],
      logs: [{ id: "dl1", createdAt: at(-2, 10), tags: ["Visita al inmueble"], text: "Tomé fotos y medidas del apartamento.", nextAt: at(0, 9, 30), nextDetail: "Enviar avalúo y propuesta de precio." }],
    },
    {
      ...base, id: o2, phone: "3157788990", name: "Jorge Salazar", status: "activo", clientType: 3,
      properties: [{ id: "demo-owner-2-p1", operation: "ambos", saleValue: 780000000, rentValue: 4200000, neighborhood: "El Poblado", area: 140, rooms: 3, baths: 3.5, parking: 2 }],
      logs: [{ id: "dl2", createdAt: at(-1, 16), tags: ["Llamada realizada"], text: "Acepta exclusividad por 3 meses.", nextAt: at(0, 15), nextDetail: "Firmar contrato de corretaje." }],
    },
    {
      ...base, id: "demo-int-1", phone: "3001234567", name: "Laura Gómez", status: "activo", clientType: 4, linkedOwnerIds: [o1], linkedPropertyIds: ["demo-owner-1-p1"],
      logs: [{ id: "dl3", createdAt: at(-1, 11), tags: ["Mensaje WhatsApp"], text: "Pidió más fotos del apartamento en Laureles.", nextAt: at(0, 11), nextDetail: "Agendar visita al inmueble." }],
    },
    {
      ...base, id: "demo-busca-1", phone: "3209876543", name: "Andrés Peña", status: "activo", clientType: 5, linkedOwnerIds: [o2], linkedPropertyIds: ["demo-owner-2-p1"],
      logs: [{ id: "dl4", createdAt: at(-3, 9), tags: ["Envío de opciones"], text: "Busca arriendo de 3 habitaciones, hasta 4.5 M.", nextAt: at(1, 10), nextDetail: "Confirmar si le interesa El Poblado." }],
    },
    { ...base, id: "demo-pc-1", phone: "3115550101", note: "Vio aviso en Envigado", status: "por_contactar", logs: [] },
    { ...base, id: "demo-desc-1", phone: "3185550202", name: "Carlos Ruiz", status: "descartado", discardReason: "Fuera de presupuesto", logs: [] },
  ];
}

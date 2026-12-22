import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, Mail, MessageCircle } from "lucide-react";
import { canWrite, useAppState } from "@/lib/nexhom/store";
import {
  CLIENT_TYPES,
  CLIENT_TYPE_LABELS,
  OPERATION_LABELS,
  type ClientType,
  type ContactStatus,
  type Operation,
} from "@/lib/nexhom/types";
import {
  buildReport,
  DEFAULT_FILTERS,
  REPORT_FIELD_LABELS,
  REPORT_STATUS_LABELS,
  reportSummary,
  type ReportFilters,
  type ReportRow,
} from "@/lib/nexhom/report";
import { formatCOP } from "@/lib/nexhom/rules";

export const Route = createFileRoute("/_authenticated/reportes")({
  head: () => ({
    meta: [
      { title: "Reportes · NEXHAB" },
      { name: "description", content: "Filtra tus clientes e inmuebles y exporta a Excel." },
      { property: "og:title", content: "Reportes · NEXHAB" },
      { property: "og:description", content: "Filtra tus clientes e inmuebles y exporta a Excel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Reports,
});

const sel = "h-11 w-full rounded-xl border bg-card px-3 text-sm";

function Reports() {
  const { contacts } = useAppState();
  const [f, setF] = useState<ReportFilters>(DEFAULT_FILTERS);
  const [selectedFields, setSelectedFields] = useState<(keyof Omit<ReportRow, "contactId">)[]>([
    ...REPORT_FIELD_LABELS,
  ]);
  const up = (p: Partial<ReportFilters>) => setF((x) => ({ ...x, ...p }));
  const rows = useMemo(() => buildReport(contacts, f), [contacts, f]);
  const summary = reportSummary(rows, f);
  const dateStr = new Date().toLocaleDateString("es-CO");

  const download = async () => {
    if (!canWrite()) {
      toast.error("Tu plan venció. Actívalo en Ajustes para exportar.");
      return;
    }
    if (rows.length === 0) {
      toast.error("No hay registros para exportar");
      return;
    }
    if (selectedFields.length === 0) {
      toast.error("Selecciona al menos un campo para exportar");
      return;
    }
    const XLSX = await import("xlsx");
    const data = rows.map((r) =>
      Object.fromEntries(selectedFields.map((field) => [field, r[field]])),
    );
    const ws = XLSX.utils.json_to_sheet(data);
    ws["!cols"] = Object.keys(data[0] ?? {}).map((k) => ({ wch: Math.max(12, k.length + 2) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reporte");
    XLSX.writeFile(wb, `Reporte_NEXHAB_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("Excel descargado");
  };

  const mailto = `mailto:?subject=${encodeURIComponent(`Reporte Comercial NEXHAB — ${dateStr}`)}&body=${encodeURIComponent(`${summary}\n\n(Adjunto el archivo Excel descargado desde NEXHAB.)`)}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(summary)}`;

  return (
    <div className="space-y-4 px-4 pb-6 pt-5">
      <h1 className="page-heading font-display text-2xl font-bold">Reportes</h1>
      <section className="grid grid-cols-2 gap-2 rounded-2xl border bg-card p-4">
        <label className="col-span-2 text-xs font-semibold">
          Tipo de cliente
          <select
            className={`${sel} mt-1`}
            value={String(f.type)}
            onChange={(e) =>
              up({
                type: e.target.value === "todos" ? "todos" : (Number(e.target.value) as ClientType),
              })
            }
          >
            <option value="todos">Todos</option>
            {CLIENT_TYPES.map((t) => (
              <option key={t} value={t}>
                Tipo {t} · {CLIENT_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold">
          Tipo de operación
          <select
            className={`${sel} mt-1`}
            value={f.operation}
            onChange={(e) => up({ operation: e.target.value as Operation | "todos" })}
          >
            <option value="todos">Todos</option>
            {(["venta", "arriendo", "ambos"] as Operation[]).map((o) => (
              <option key={o} value={o}>
                {o === "ambos" ? "Ambos" : OPERATION_LABELS[o]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold">
          Estado
          <select
            className={`${sel} mt-1`}
            value={f.status}
            onChange={(e) => up({ status: e.target.value as ContactStatus | "todos" })}
          >
            <option value="todos">Todos</option>
            {(["activo", "por_contactar", "descartado"] as ContactStatus[]).map((s) => (
              <option key={s} value={s}>
                {REPORT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="col-span-2 text-xs font-semibold">
          Barrio
          <input
            className={`${sel} mt-1`}
            value={f.zone}
            onChange={(e) => up({ zone: e.target.value })}
            placeholder="Ej. Laureles"
          />
        </label>
        <label className="col-span-2 text-xs font-semibold">
          Rango de fechas por
          <select
            className={`${sel} mt-1`}
            value={f.dateField}
            onChange={(e) => up({ dateField: e.target.value as "creacion" | "proxima" })}
          >
            <option value="creacion">Fecha de creación</option>
            <option value="proxima">Próxima gestión programada</option>
          </select>
        </label>
        <label className="text-xs font-semibold">
          Desde
          <input
            type="date"
            className={`${sel} mt-1`}
            value={f.from}
            onChange={(e) => up({ from: e.target.value })}
          />
        </label>
        <label className="text-xs font-semibold">
          Hasta
          <input
            type="date"
            className={`${sel} mt-1`}
            value={f.to}
            onChange={(e) => up({ to: e.target.value })}
          />
        </label>
        <button
          type="button"
          onClick={() => setF(DEFAULT_FILTERS)}
          className="col-span-2 h-9 text-xs font-semibold text-muted-foreground"
        >
          Limpiar filtros
        </button>
      </section>

      <section className="rounded-2xl border bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="section-heading flex-1 text-sm font-bold">Campos del reporte</h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSelectedFields([...REPORT_FIELD_LABELS])}
              className="text-xs font-semibold text-primary"
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setSelectedFields([])}
              className="text-xs font-semibold text-muted-foreground"
            >
              Ninguno
            </button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {REPORT_FIELD_LABELS.map((field) => (
            <label key={field} className="flex min-h-9 items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={selectedFields.includes(field)}
                onChange={(e) =>
                  setSelectedFields((current) =>
                    e.target.checked ? [...current, field] : current.filter((x) => x !== field),
                  )
                }
                className="size-4 accent-primary"
              />
              {field}
            </label>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={download}
          className="col-span-3 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-bold text-primary-foreground"
        >
          <Download className="size-4" />
          Descargar Excel
        </button>
        <a
          href={mailto}
          className="col-span-1 inline-flex h-11 items-center justify-center gap-1 rounded-xl border text-sm font-semibold"
        >
          <Mail className="size-4" />
          Correo
        </a>
        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          className="col-span-2 inline-flex h-11 items-center justify-center gap-1 rounded-xl bg-success text-sm font-semibold text-success-foreground"
        >
          <MessageCircle className="size-4" />
          Enviar por WhatsApp
        </a>
      </div>

      <p className="px-1 text-sm font-semibold">
        <span className="text-warning-ink">{rows.length}</span> registro(s)
      </p>
      <div className="overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface text-muted-foreground">
            <tr>
              {selectedFields.map((h) => (
                <th key={h} className="px-3 py-2 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${r.contactId}-${i}`} className="border-t">
                {selectedFields.map((field) => (
                  <td key={field} className="px-3 py-2">
                    {field === "Nombre del Cliente" ? (
                      <Link
                        to="/contacto/$id"
                        params={{ id: r.contactId }}
                        className="font-semibold text-primary underline-offset-2 hover:underline"
                      >
                        {r[field] || "Sin nombre"}
                      </Link>
                    ) : typeof r[field] === "number" &&
                      ["Valor Venta", "Valor Arriendo", "Valor administración"].includes(field) ? (
                      formatCOP(r[field] as number)
                    ) : (
                      String(r[field] ?? "")
                    )}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={Math.max(1, selectedFields.length)}
                  className="px-3 py-8 text-center text-muted-foreground"
                >
                  Sin resultados con estos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

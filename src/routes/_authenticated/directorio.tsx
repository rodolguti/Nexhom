import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { useAppState } from "@/lib/nexhom/store";
import { ContactCard } from "@/components/nexhom/ContactCard";
import { CLIENT_TYPES, CLIENT_TYPE_LABELS, type ClientType } from "@/lib/nexhom/types";
import { cleanDigits, contactProperties, linkedProperties, phoneKeys } from "@/lib/nexhom/rules";

export const Route = createFileRoute("/_authenticated/directorio")({
  head: () => ({
    meta: [
      { title: "Directorio · NEXHOM" },
      { name: "description", content: "Contactos y clientes filtrados por estado y tipo." },
      { property: "og:title", content: "Directorio · NEXHOM" },
      { property: "og:description", content: "Contactos y clientes filtrados por estado y tipo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Directory,
});

function Directory() {
  const { contacts } = useAppState();
  const [filter, setFilter] = useState<ClientType | "todos" | "descartado">("todos");
  const [q, setQ] = useState("");

  const ql = q.trim().toLowerCase();
  const list = contacts.filter((c) => {
    if (filter === "descartado" && c.status !== "descartado") return false;
    if (typeof filter === "number" && c.clientType !== filter) return false;
    if (ql) {
      const propertyText = [...contactProperties(c), ...linkedProperties(c, contacts)]
        .map((x) => `${x.neighborhood ?? ""} ${x.address ?? ""}`)
        .join(" ");
      const hay = `${c.name ?? ""} ${c.note ?? ""} ${propertyText}`.toLowerCase();
      const d = cleanDigits(ql);
      if (!hay.includes(ql) && !(d && phoneKeys(c).some((k) => k.includes(d)))) return false;
    }
    return true;
  });

  return (
    <div>
      <header className="sticky top-0 z-10 space-y-3 border-b bg-background/95 px-4 pb-3 pt-6 backdrop-blur">
        <h1 className="page-heading font-display font-bold">Directorio</h1>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nombre o Barrio"
            className="h-11 w-full rounded-xl border bg-card pl-9 pr-3 outline-hidden focus:ring-2 focus:ring-ring"
          />
        </div>
        <label className="block text-sm font-semibold">
          Filtrar por
          <select
            value={String(filter)}
            onChange={(e) => {
              const value = e.target.value;
              setFilter(
                value === "todos" || value === "descartado" ? value : (Number(value) as ClientType),
              );
            }}
            className="mt-1 h-11 w-full rounded-xl border bg-card px-3"
          >
            <option value="todos">Todos los contactos</option>
            <option value="descartado">Descartado</option>
            <optgroup label="Tipo de cliente">
              {CLIENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {CLIENT_TYPE_LABELS[type]}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
      </header>
      <div className="space-y-2 px-4 py-4">
        <p className="px-1 text-xs text-muted-foreground">{list.length} contacto(s)</p>
        {list.map((c) => (
          <ContactCard key={c.id} c={c} />
        ))}
        {list.length === 0 && (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            Sin resultados.
          </p>
        )}
      </div>
    </div>
  );
}

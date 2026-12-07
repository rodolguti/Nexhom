import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { useAppState } from "@/lib/nexhom/store";
import { ContactCard } from "@/components/nexhom/ContactCard";
import {
  CLIENT_TYPES,
  CLIENT_TYPE_LABELS,
  STATUS_LABELS,
  type ClientType,
  type ContactStatus,
} from "@/lib/nexhom/types";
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

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`min-h-11 w-full whitespace-normal rounded-xl border px-2 py-2 text-center text-sm font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
    >
      {children}
    </button>
  );
}

function Directory() {
  const { contacts } = useAppState();
  const [status, setStatus] = useState<ContactStatus | "todos">("todos");
  const [type, setType] = useState<ClientType | "todos">("todos");
  const [q, setQ] = useState("");

  const ql = q.trim().toLowerCase();
  const list = contacts.filter((c) => {
    if (status !== "todos" && c.status !== status) return false;
    if (type !== "todos" && c.clientType !== type) return false;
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
        <h1 className="font-display text-2xl font-bold">Directorio</h1>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar nombre, número o barrio"
            className="h-11 w-full rounded-xl border bg-card pl-9 pr-3 outline-hidden focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Chip on={status === "todos"} onClick={() => setStatus("todos")}>
            Todos
          </Chip>
          {(Object.keys(STATUS_LABELS) as ContactStatus[])
            .filter((s) => s === "descartado")
            .map((s) => (
              <Chip key={s} on={status === s} onClick={() => setStatus(s)}>
                {STATUS_LABELS[s]}
              </Chip>
            ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {CLIENT_TYPES.map((t) => (
            <Chip key={t} on={type === t} onClick={() => setType(type === t ? "todos" : t)}>
              {CLIENT_TYPE_LABELS[t]}
            </Chip>
          ))}
        </div>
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

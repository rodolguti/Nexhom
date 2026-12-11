import { Link } from "@tanstack/react-router";
import type { Contact } from "@/lib/nexhom/types";
import { CLIENT_TYPE_LABELS, OPERATION_LABELS, STATUS_LABELS } from "@/lib/nexhom/types";
import { contactProperties, displayPhone, formatCOP } from "@/lib/nexhom/rules";
import { PhoneActions } from "./PhoneActions";

export function StatusBadge({ c }: { c: Contact }) {
  const cls =
    c.status === "activo"
      ? "bg-primary/8 text-primary"
      : c.status === "descartado"
        ? "bg-muted text-muted-foreground"
        : "bg-warning/15 text-warning-ink";
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>
      {STATUS_LABELS[c.status]}
    </span>
  );
}

export function TypeBadge({ c }: { c: Contact }) {
  if (!c.clientType) return null;
  return (
    <span className="inline-block rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning-ink">
      T{c.clientType} · {CLIENT_TYPE_LABELS[c.clientType]}
    </span>
  );
}

export function ContactCard({ c }: { c: Contact }) {
  if (c.isRestricted)
    return (
      <article className="rounded-2xl border bg-card p-4 shadow-card">
        <p className="truncate font-semibold">{c.name || "Contacto sin nombre"}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {c.status !== "por_contactar" && <StatusBadge c={c} />}
          <TypeBadge c={c} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Activa un plan para consultar el detalle
        </p>
      </article>
    );
  return (
    <Link
      to="/contacto/$id"
      params={{ id: c.id }}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card p-4 shadow-card"
    >
      <div className="min-w-0">
        <p className="truncate font-semibold">{c.name ?? " "}</p>
        <p className="font-mono text-xs text-muted-foreground">
          {displayPhone(c.countryCode, c.phone)}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {c.status !== "por_contactar" && <StatusBadge c={c} />}
          <TypeBadge c={c} />
        </div>
        {c.status === "descartado" && c.discardReason && (
          <p className="mt-1 text-xs text-muted-foreground">Motivo: {c.discardReason}</p>
        )}
        {c.status === "por_contactar" && c.note && (
          <p className="mt-1 truncate text-xs text-muted-foreground">{c.note}</p>
        )}
      </div>
      <PhoneActions contact={c} compact />
    </Link>
  );
}

export function OwnerMiniCard({
  c,
  propertyIds,
}: {
  c: Contact;
  propertyIds?: string[] | undefined;
}) {
  const all = contactProperties(c);
  const props =
    propertyIds && propertyIds.length ? all.filter((p) => propertyIds.includes(p.id)) : all;
  return (
    <Link
      to="/contacto/$id"
      params={{ id: c.id }}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-3"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">
          {c.name || displayPhone(c.countryCode, c.phone)}
        </p>
        {props.length === 0 && (
          <p className="text-xs text-muted-foreground">Sin inmuebles registrados</p>
        )}
        {props.map((p) => (
          <p key={p.id} className="truncate text-xs text-muted-foreground">
            <span className="font-semibold text-warning-ink">{OPERATION_LABELS[p.operation]}</span>{" "}
            · {p.neighborhood || "Sin barrio"}
            {p.saleValue !== undefined && ` · ${formatCOP(p.saleValue)}`}
            {p.rentValue !== undefined && ` · ${formatCOP(p.rentValue)}/mes`}
          </p>
        ))}
      </div>
      <PhoneActions contact={c} compact />
    </Link>
  );
}

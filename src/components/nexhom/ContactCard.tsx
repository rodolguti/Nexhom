import { Link } from "@tanstack/react-router";
import type { Contact } from "@/lib/nexhom/types";
import { CLIENT_TYPE_LABELS, OPERATION_LABELS, STATUS_LABELS } from "@/lib/nexhom/types";
import { displayPhone, formatCOP } from "@/lib/nexhom/rules";
import { PhoneActions } from "./PhoneActions";

export function StatusBadge({ c }: { c: Contact }) {
  const cls =
    c.status === "activo"
      ? "bg-success/12 text-success"
      : c.status === "descartado"
        ? "bg-muted text-muted-foreground"
        : "bg-warning/15 text-warning-ink";
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{STATUS_LABELS[c.status]}</span>;
}

export function TypeBadge({ c }: { c: Contact }) {
  if (c.status !== "activo" || !c.clientType) return null;
  return (
    <span className="inline-block rounded-full bg-primary/8 px-2 py-0.5 text-[11px] font-semibold text-primary">
      T{c.clientType} · {CLIENT_TYPE_LABELS[c.clientType]}
    </span>
  );
}

export function ContactCard({ c }: { c: Contact }) {
  return (
    <Link
      to="/contacto/$id"
      params={{ id: c.id }}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card p-4 shadow-card"
    >
      <div className="min-w-0">
        <p className="truncate font-semibold">{c.name || displayPhone(c.countryCode, c.phone)}</p>
        {c.name && <p className="font-mono text-xs text-muted-foreground">{displayPhone(c.countryCode, c.phone)}</p>}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <StatusBadge c={c} />
          <TypeBadge c={c} />
        </div>
        {c.status === "descartado" && c.discardReason && (
          <p className="mt-1 text-xs text-muted-foreground">Motivo: {c.discardReason}</p>
        )}
        {c.status === "por_contactar" && c.note && <p className="mt-1 truncate text-xs text-muted-foreground">{c.note}</p>}
      </div>
      <PhoneActions contact={c} compact />
    </Link>
  );
}

export function OwnerMiniCard({ c }: { c: Contact }) {
  return (
    <Link
      to="/contacto/$id"
      params={{ id: c.id }}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-3"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{c.name || displayPhone(c.countryCode, c.phone)}</p>
        <p className="truncate text-xs text-muted-foreground">
          {c.property?.neighborhood || "Sin barrio"} · {c.property ? OPERATION_LABELS[c.property.operation] : "—"}
        </p>
        <p className="text-xs font-semibold text-primary">
          {c.property?.saleValue !== undefined && formatCOP(c.property.saleValue)}
          {c.property?.saleValue !== undefined && c.property?.rentValue !== undefined && " · "}
          {c.property?.rentValue !== undefined && `${formatCOP(c.property.rentValue)}/mes`}
        </p>
      </div>
      <PhoneActions contact={c} compact />
    </Link>
  );
}

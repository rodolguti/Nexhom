import { Link } from "@tanstack/react-router";
import type { Contact } from "@/lib/nexhom/types";
import { CLIENT_TYPE_LABELS, OPERATION_LABELS, STATUS_LABELS } from "@/lib/nexhom/types";
import { contactProperties, displayPhone, formatCOP } from "@/lib/nexhom/rules";
import { PhoneActions } from "./PhoneActions";
import { UserRound } from "lucide-react";

export function ContactAvatar({ name }: { name?: string | undefined }) {
  const words = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  const initials =
    words.length > 1
      ? `${words[0]?.[0] ?? ""}${words[words.length - 1]?.[0] ?? ""}`
      : words[0]?.slice(0, 2);
  return (
    <span className="contact-avatar" aria-hidden="true">
      {initials ? initials.toLocaleUpperCase("es-CO") : <UserRound className="size-5" />}
    </span>
  );
}

export function StatusBadge({ c, inverse = false }: { c: Contact; inverse?: boolean }) {
  if (inverse)
    return (
      <span className="status-badge-inverse rounded-full border px-2.5 py-1 text-sm font-semibold">
        {STATUS_LABELS[c.status]}
      </span>
    );
  const cls =
    c.status === "activo"
      ? "bg-primary/8 text-primary"
      : c.status === "descartado"
        ? "bg-muted text-muted-foreground"
        : "bg-warning/15 text-warning-ink";
  return (
    <span className={`rounded-full px-2 py-1 text-sm font-semibold ${cls}`}>
      {STATUS_LABELS[c.status]}
    </span>
  );
}

export function TypeBadge({ c, inverse = false }: { c: Contact; inverse?: boolean }) {
  if (!c.clientType) return null;
  if (inverse)
    return (
      <span className="status-badge-inverse inline-block rounded-full border border-[#D4AF37]/70 px-2.5 py-1 text-sm font-semibold">
        T{c.clientType} · {CLIENT_TYPE_LABELS[c.clientType]}
      </span>
    );
  return (
    <span className="inline-block rounded-full bg-warning/15 px-2 py-1 text-sm font-semibold text-warning-ink">
      T{c.clientType} · {CLIENT_TYPE_LABELS[c.clientType]}
    </span>
  );
}

export function ContactCard({ c }: { c: Contact }) {
  if (c.isRestricted)
    return (
      <article className="contact-row-card">
        <ContactAvatar name={c.name} />
        <div className="min-w-0">
          <p className="min-h-6 truncate font-semibold">{c.name ?? " "}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {c.status !== "por_contactar" && <StatusBadge c={c} />}
            <TypeBadge c={c} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">Activa un plan para abrir el detalle</p>
        </div>
      </article>
    );
  return (
    <Link to="/contacto/$id" params={{ id: c.id }} className="contact-row-card">
      <ContactAvatar name={c.name} />
      <div className="min-w-0">
        <p className="min-h-6 truncate font-semibold">{c.name ?? " "}</p>
        <p className="whitespace-nowrap font-mono text-sm text-muted-foreground">
          {displayPhone(c.countryCode, c.phone)}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {c.status !== "por_contactar" && <StatusBadge c={c} />}
          <TypeBadge c={c} />
        </div>
        {c.status === "descartado" && c.discardReason && (
          <p className="mt-1 text-sm text-muted-foreground">Motivo: {c.discardReason}</p>
        )}
        {c.status === "por_contactar" && c.note && (
          <p className="mt-1 truncate text-sm text-muted-foreground">{c.note}</p>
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

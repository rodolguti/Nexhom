import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, CalendarCheck2, AlertTriangle, CalendarClock, Users, BarChart3, Settings } from "lucide-react";
import { useAppState } from "@/lib/nexhom/store";
import { nextAction, displayPhone, contactProperties } from "@/lib/nexhom/rules";
import { PhoneActions } from "@/components/nexhom/PhoneActions";
import { TypeBadge } from "@/components/nexhom/ContactCard";
import { openQuickCapture } from "@/components/nexhom/QuickCapture";
import type { Contact } from "@/lib/nexhom/types";
import { OWNER_CLIENT_TYPES } from "@/lib/nexhom/types";

export const Route = createFileRoute("/_authenticated/hoy")({
  head: () => ({
    meta: [
      { title: "Hoy · NEXHOM" },
      { name: "description", content: "Tu agenda comercial inmobiliaria del día: llamadas, visitas y seguimientos." },
      { property: "og:title", content: "Hoy · NEXHOM" },
      { property: "og:description", content: "Tu agenda comercial inmobiliaria del día." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Today,
});

type Item = { c: Contact; at: Date; detail: string };

function Today() {
  const { contacts } = useAppState();
  const now = new Date();
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const end = new Date(start); end.setDate(end.getDate() + 1);

  const items: Item[] = contacts
    .filter((c) => c.status !== "descartado")
    .flatMap((c) => {
      const na = nextAction(c);
      return na ? [{ c, at: new Date(na.at), detail: na.detail }] : [];
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  const overdue = items.filter((i) => i.at < start);
  const today = items.filter((i) => i.at >= start && i.at < end);
  const upcoming = items.filter((i) => i.at >= end).slice(0, 5);
  const pending = contacts.filter((c) => c.status === "por_contactar");

  const dateLabel = now.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div>
      <header className="border-b bg-surface px-5 pb-5 pt-5">
        <h1 className="font-display text-3xl font-bold capitalize">{dateLabel}</h1>
        <div className="mt-4 flex gap-3 text-sm">
          <Stat n={today.length} label="Hoy" />
          <Stat n={overdue.length} label="Atrasadas" warn={overdue.length > 0} />
          <Stat n={pending.length} label="Por contactar" />
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 px-4 py-5" aria-label="Menú principal">
        <Link to="/hoy" className="min-h-36 rounded-2xl border bg-card p-4 shadow-card"><CalendarClock className="size-7 text-primary" /><h2 className="mt-3 font-display text-lg font-bold">Hoy</h2><p className="mt-1 text-xs text-muted-foreground">{today.length} gestiones · {overdue.length} atrasadas</p></Link>
        <Link to="/directorio" className="min-h-36 rounded-2xl border bg-card p-4 shadow-card"><Users className="size-7 text-primary" /><h2 className="mt-3 font-display text-lg font-bold">Directorio</h2><p className="mt-1 text-xs text-muted-foreground">{contacts.length} contactos</p></Link>
        <Link to="/reportes" className="min-h-36 rounded-2xl border bg-card p-4 shadow-card"><BarChart3 className="size-7 text-primary" /><h2 className="mt-3 font-display text-lg font-bold">Reportes</h2><p className="mt-1 text-xs text-muted-foreground">Filtra y exporta tu actividad</p></Link>
        <Link to="/ajustes" className="min-h-36 rounded-2xl border bg-card p-4 shadow-card"><Settings className="size-7 text-primary" /><h2 className="mt-3 font-display text-lg font-bold">Ajustes</h2><p className="mt-1 text-xs text-muted-foreground">Cuenta, tema y recordatorios</p></Link>
        <button type="button" onClick={openQuickCapture} className="col-span-2 inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-primary text-base font-bold text-primary-foreground shadow-fab"><Plus className="size-5" />Captura rápida</button>
      </section>

      {contacts.length === 0 ? (
        <div className="px-5 py-16 text-center">
          <div className="mx-auto grid size-20 place-items-center rounded-3xl bg-warning/15 text-warning-ink">
            <CalendarCheck2 className="size-10" />
          </div>
          <h2 className="mt-6 font-display text-2xl font-bold">Bienvenido a NEXHOM</h2>
          <p className="mx-auto mt-2 max-w-xs text-muted-foreground">
            Tu agenda está vacía. Empieza registrando el primer número de un cliente.
          </p>
          <button
            type="button"
            onClick={openQuickCapture}
            className="mt-8 inline-flex h-14 items-center gap-2 rounded-2xl bg-primary px-6 text-base font-bold text-primary-foreground shadow-fab"
          >
            <Plus className="size-5" /> Registrar primer número
          </button>
        </div>
      ) : (
        <div className="space-y-6 px-4 py-5">
          {overdue.length > 0 && (
            <Section title="Atrasadas" icon={<AlertTriangle className="size-4 text-warning" />}>
              {overdue.map((i) => <AgendaCard key={i.c.id} item={i} late />)}
            </Section>
          )}
          <Section title="Agenda de hoy">
            {today.length === 0 ? (
              <p className="rounded-2xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                Nada programado para hoy.
              </p>
            ) : (
              today.map((i) => <AgendaCard key={i.c.id} item={i} />)
            )}
          </Section>
          {pending.length > 0 && (
            <Section title={`Por contactar (${pending.length})`}>
              {pending.slice(0, 5).map((c) => (
                <Link key={c.id} to="/contacto/$id" params={{ id: c.id }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card p-4 shadow-card">
                  <div className="min-w-0">
                    <p className="font-mono font-semibold">{displayPhone(c.countryCode, c.phone)}</p>
                    {c.note && <p className="truncate text-xs text-muted-foreground">{c.note}</p>}
                  </div>
                  <PhoneActions contact={c} compact />
                </Link>
              ))}
            </Section>
          )}
          {upcoming.length > 0 && (
            <Section title="Próximos días">
              {upcoming.map((i) => <AgendaCard key={i.c.id} item={i} showDate />)}
            </Section>
          )}
        </div>
      )}
    </div>
  );
}

function Stat({ n, label, warn }: { n: number; label: string; warn?: boolean }) {
  return (
    <div className={`flex-1 rounded-xl px-3 py-2 ${warn ? "border border-warning bg-warning/15 text-warning-ink" : "border bg-card"}`}>
      <p className="font-display text-2xl font-bold">{n}</p>
      <p className="text-xs opacity-80">{label}</p>
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {icon}{title}
      </h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function AgendaCard({ item, late, showDate }: { item: Item; late?: boolean; showDate?: boolean }) {
  const { c, at, detail } = item;
  const time = at.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });
  const day = at.toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" });
  const owner = c.clientType && OWNER_CLIENT_TYPES.includes(c.clientType) ? contactProperties(c).map((x) => x.neighborhood).filter(Boolean).join(", ") : undefined;
  return (
    <Link to="/contacto/$id" params={{ id: c.id }}
      className={`grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border bg-card p-4 shadow-card ${late ? "border-warning" : ""}`}>
      <div className="w-16 shrink-0 text-center">
        <p className={`font-display text-lg font-bold leading-tight ${late ? "text-warning-ink" : "text-primary"}`}>{time}</p>
        {(late || showDate) && <p className="text-[11px] capitalize text-muted-foreground">{day}</p>}
      </div>
      <div className="min-w-0 space-y-2">
        <div>
          <p className="truncate font-semibold">{c.name || displayPhone(c.countryCode, c.phone)}</p>
          {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
          {owner && <p className="text-xs text-muted-foreground">Inmueble en {owner}</p>}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="min-w-0"><TypeBadge c={c} /></div>
          <PhoneActions contact={c} compact />
        </div>
      </div>
    </Link>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft,
  AlertTriangle,
  CalendarCheck2,
  Plus,
  Users,
  BarChart3,
  Settings,
  ArrowUpRight,
} from "lucide-react";
import { useAppState } from "@/lib/nexhom/store";
import { displayPhone, contactProperties } from "@/lib/nexhom/rules";
import { PhoneActions } from "@/components/nexhom/PhoneActions";
import { TypeBadge, ContactCard } from "@/components/nexhom/ContactCard";
import { openQuickCapture } from "@/components/nexhom/QuickCapture";
import type { Contact } from "@/lib/nexhom/types";
import { OWNER_CLIENT_TYPES } from "@/lib/nexhom/types";

export const Route = createFileRoute("/_authenticated/hoy")({
  head: () => ({
    meta: [
      { title: "Inicio · NEXHAB" },
      { name: "description", content: "Menú principal y gestiones pendientes de NEXHAB." },
      { property: "og:title", content: "Inicio · NEXHAB" },
      { property: "og:description", content: "Menú principal y gestiones pendientes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Today,
});

type Item = { c: Contact; logId: string; at: Date; detail: string };
type View = "inicio" | "hoy" | "atrasadas" | "por_contactar";

function Today() {
  const { contacts, account } = useAppState();
  const [view, setView] = useState<View>("inicio");
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const items: Item[] = contacts
    .filter((c) => c.status !== "descartado")
    .flatMap((c) => {
      return c.logs
        .filter((log) => !!log.nextAt && !log.resultText?.trim())
        .map((log) => ({
          c,
          logId: log.id,
          at: new Date(log.nextAt!),
          detail: log.nextDetail ?? "",
        }));
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const overdue = items.filter((i) => i.at < start);
  const tomorrow = new Date(start);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const today = items.filter((i) => i.at >= start && i.at < tomorrow);
  const overdueContacts = new Set(overdue.map((item) => item.c.id)).size;
  const todayContacts = new Set(today.map((item) => item.c.id)).size;
  const pending = contacts.filter((c) => c.status !== "descartado" && c.logs.length === 0);
  const activeCount = contacts.filter((c) => c.status === "activo").length;
  const userName = account?.fullName.trim().split(/\s+/)[0];
  const greeting =
    now.getHours() < 12 ? "Buenos días" : now.getHours() < 19 ? "Buenas tardes" : "Buenas noches";
  const dateLabel = now.toLocaleDateString("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  if (view !== "inicio") {
    const title =
      view === "atrasadas"
        ? "Gestiones atrasadas"
        : view === "hoy"
          ? "Gestiones de hoy"
          : "Por contactar";
    return (
      <div className="space-y-3 px-4 pb-6 pt-5">
        <button
          type="button"
          onClick={() => setView("inicio")}
          className="inline-flex h-10 items-center gap-2 text-sm font-semibold text-primary"
        >
          <ArrowLeft className="size-4" />
          Volver al inicio
        </button>
        <h1 className="page-heading font-display text-xl font-bold">{title}</h1>
        <p className="text-sm text-muted-foreground">
          {view === "atrasadas"
            ? `${overdueContacts} contacto(s) con gestión pendiente`
            : view === "hoy"
              ? `${todayContacts} contacto(s) con gestión para hoy`
              : `${pending.length} contacto(s) por contactar`}
        </p>
        {view === "atrasadas"
          ? overdue.map((item) => <AgendaCard key={item.logId} item={item} late />)
          : view === "hoy"
            ? today.map((item) => <AgendaCard key={item.logId} item={item} />)
            : pending.map((c) => <ContactCard key={c.id} c={c} />)}
        {((view === "atrasadas" && overdue.length === 0) ||
          (view === "hoy" && today.length === 0) ||
          (view === "por_contactar" && pending.length === 0)) && (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No hay contactos en esta lista.
          </p>
        )}
      </div>
    );
  }

  return (
    <div>
      <header className="home-header border-b bg-surface">
        <p className="text-base font-semibold text-muted-foreground">
          {greeting}
          {userName ? `, ${userName}` : ""}
        </p>
        <h1 className="page-heading mt-2 font-display text-2xl font-bold capitalize">
          {dateLabel}
        </h1>
        <p className="mt-2 text-base text-muted-foreground">Tu agenda comercial, clara y al día.</p>
      </header>
      <section className="grid grid-cols-2 gap-3 px-4 py-5" aria-label="Menú principal">
        <button
          type="button"
          onClick={openQuickCapture}
          className="home-action-card home-action-card-primary cursor-pointer"
        >
          <span className="home-action-icon">
            <Plus className="size-6" />
          </span>
          <span className="mt-3 block w-full">
            <span className="flex items-center justify-between gap-1 font-display text-base font-bold">
              Captura rápida <ArrowUpRight className="size-4 shrink-0" />
            </span>
            <span className="brand-panel-muted mt-1 block text-base">
              Registra un nuevo contacto
            </span>
          </span>
        </button>
        <Link to="/directorio" className="home-action-card">
          <span className="home-action-icon">
            <Users className="size-6" />
          </span>
          <span className="mt-3 block w-full">
            <span className="flex items-center justify-between gap-1 font-display text-base font-bold">
              Directorio <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
            </span>
            <span className="mt-1 block text-base text-muted-foreground">
              {contacts.length} contactos
            </span>
          </span>
        </Link>
        <Link to="/reportes" className="home-action-card">
          <span className="home-action-icon">
            <BarChart3 className="size-6" />
          </span>
          <span className="mt-3 block w-full">
            <span className="flex items-center justify-between gap-1 font-display text-base font-bold">
              Reportes <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
            </span>
            <span className="mt-1 block text-base text-muted-foreground">
              Filtra y exporta tu actividad
            </span>
          </span>
        </Link>
        <Link to="/ajustes" className="home-action-card">
          <span className="home-action-icon">
            <Settings className="size-6" />
          </span>
          <span className="mt-3 block w-full">
            <span className="flex items-center justify-between gap-1 font-display text-base font-bold">
              Ajustes <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
            </span>
            <span className="mt-1 block text-base text-muted-foreground">
              Cuenta, tema y recordatorios
            </span>
          </span>
        </Link>
      </section>

      {contacts.length === 0 ? (
        <div className="px-5 py-16 text-center">
          <div className="mx-auto grid size-20 place-items-center rounded-3xl bg-warning/15 text-warning-ink">
            <CalendarCheck2 className="size-10" />
          </div>
          <h2 className="mt-6 font-display text-2xl font-bold">Bienvenido a NEXHAB</h2>
          <p className="mx-auto mt-2 max-w-xs text-muted-foreground">
            Tu agenda está vacía. Empieza registrando el primer número de un cliente.
          </p>
        </div>
      ) : null}
      <section className="space-y-3 px-4 pb-5" aria-label="Gestiones agendadas">
        <div className="agenda-board">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">Gestiones agendadas</h2>
              <p className="text-sm text-muted-foreground">El siguiente paso de tu cartera</p>
            </div>
            <CalendarCheck2 className="size-6 text-warning-ink" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => setView("hoy")} className="agenda-stat">
              <span className="agenda-stat-count">
                <CalendarCheck2 className="size-5 text-primary" />
                {todayContacts}
              </span>
              <span className="text-base text-muted-foreground">Hoy</span>
            </button>
            <button type="button" onClick={() => setView("por_contactar")} className="agenda-stat">
              <span className="agenda-stat-count">
                <Users className="size-5 text-primary" />
                {pending.length}
              </span>
              <span className="text-base text-muted-foreground">Por contactar</span>
            </button>
            <button
              type="button"
              onClick={() => setView("atrasadas")}
              className={`agenda-stat ${overdue.length ? "border-warning" : ""}`}
            >
              <span className="agenda-stat-count">
                <AlertTriangle className="size-5 text-warning" />
                {overdueContacts}
              </span>
              <span className="text-base text-muted-foreground">Atrasadas</span>
            </button>
          </div>
          <p className="mt-3 border-t pt-3 text-sm text-muted-foreground">
            {activeCount} clientes activos · {contacts.length} contactos en total
          </p>
        </div>
      </section>
    </div>
  );
}

function AgendaCard({ item, late }: { item: Item; late?: boolean }) {
  const { c, at, detail } = item;
  const time = at.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });
  const day = at.toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" });
  const owner =
    c.clientType && OWNER_CLIENT_TYPES.includes(c.clientType)
      ? contactProperties(c)
          .map((x) => x.neighborhood)
          .filter(Boolean)
          .join(", ")
      : undefined;
  return (
    <Link
      to="/contacto/$id"
      params={{ id: c.id }}
      className={`grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border bg-card p-4 shadow-card ${late ? "border-warning" : ""}`}
    >
      <div className="w-16 shrink-0 text-center">
        <p
          className={`font-display text-lg font-bold leading-tight ${late ? "text-warning-ink" : "text-primary"}`}
        >
          {time}
        </p>
        <p className="text-[11px] capitalize text-muted-foreground">{day}</p>
      </div>
      <div className="min-w-0 space-y-2">
        <div>
          <p className="truncate font-semibold">{c.name || displayPhone(c.countryCode, c.phone)}</p>
          <p className="text-xs text-muted-foreground">{displayPhone(c.countryCode, c.phone)}</p>
          {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
          {owner && <p className="text-xs text-muted-foreground">Inmueble en {owner}</p>}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="min-w-0">
            <TypeBadge c={c} />
          </div>
          <PhoneActions contact={c} compact />
        </div>
      </div>
    </Link>
  );
}

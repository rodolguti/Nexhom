import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/nexhom/supabase";
import { PlanCard } from "@/components/nexhom/PlanCard";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { actions, resetStore, useAppState } from "@/lib/nexhom/store";
import { COUNTRY_CODES, REMINDER_OPTIONS } from "@/lib/nexhom/types";

export const Route = createFileRoute("/_authenticated/ajustes")({
  head: () => ({
    meta: [
      { title: "Ajustes · NEXHAB" },
      { name: "description", content: "Recordatorios, mensajes de WhatsApp y datos de prueba." },
      { property: "og:title", content: "Ajustes · NEXHAB" },
      {
        property: "og:description",
        content: "Recordatorios, mensajes de WhatsApp y datos de prueba.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-4 ">
      <h2 className="section-heading mb-3 text-xs font-bold uppercase tracking-wider">{title}</h2>
      {children}
    </section>
  );
}

function SettingsPage() {
  const { settings, contacts, account } = useAppState();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    resetStore();
    navigate({ to: "/auth", replace: true });
  };
  const hasDemo = contacts.some((c) => c.isDemo);

  const toggleOffset = (m: number, on: boolean) => {
    const set = new Set(settings.offsets);
    if (on) set.add(m);
    else set.delete(m);
    actions.updateSettings({ offsets: [...set].sort((a, b) => b - a) });
  };

  const askPermission = async () => {
    if (!("Notification" in window)) {
      toast.error("Este navegador no admite notificaciones.");
      return;
    }
    const p = await Notification.requestPermission();
    toast(
      p === "granted" ? "Notificaciones permitidas" : "Notificaciones bloqueadas en el navegador",
    );
  };

  return (
    <div className="space-y-4 px-4 pb-6 pt-6">
      <h1 className="page-heading font-display text-2xl font-bold">Ajustes</h1>
      {account && (
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="section-heading mb-2 text-xs font-bold uppercase tracking-wider">
            Perfil
          </h2>
          <p className="font-semibold">{account.fullName || "Asesor"}</p>
          <p className="text-sm text-muted-foreground">
            {account.email}
            {account.whatsapp ? ` · ${account.whatsapp}` : ""}
          </p>
          {account.isAdmin && (
            <Link
              to="/admin"
              className="mt-3 flex h-10 items-center justify-center rounded-xl border-2 border-warning text-sm font-bold text-primary"
            >
              Administrar negocio
            </Link>
          )}
        </section>
      )}
      <PlanCard />

      <Card title="Apariencia">
        <div className="flex items-center justify-between gap-3">
          <div>
            <label htmlFor="theme-dark" className="font-semibold">
              Modo oscuro
            </label>
            <p className="text-xs text-muted-foreground">
              Fondo oscuro y texto claro en este perfil.
            </p>
          </div>
          <Switch
            id="theme-dark"
            checked={settings.theme === "dark"}
            onCheckedChange={(v) => void actions.updateSettings({ theme: v ? "dark" : "light" })}
          />
        </div>
      </Card>

      <Card title="Soporte y documentos">
        <a
          href="https://wa.me/573156123974"
          target="_blank"
          rel="noreferrer"
          className="flex h-12 items-center justify-center rounded-xl border-2 border-[#D4AF37] bg-[#25D366] font-bold text-[#0F172A]"
        >
          ¿Necesitas ayuda? Escríbenos por WhatsApp
        </a>
        <div className="mt-3 flex gap-3 text-base font-semibold">
          <Link
            to="/terminos"
            className="flex min-h-11 flex-1 items-center justify-center rounded-xl border"
          >
            Términos
          </Link>
          <Link
            to="/privacidad"
            className="flex min-h-11 flex-1 items-center justify-center rounded-xl border"
          >
            Privacidad
          </Link>
        </div>
      </Card>

      <Card title="Recordatorios">
        <div className="flex items-center justify-between gap-3 border-b pb-3">
          <label htmlFor="rem-master" className="font-semibold">
            Activar recordatorios
          </label>
          <Switch
            id="rem-master"
            checked={settings.remindersOn}
            onCheckedChange={(v) => actions.updateSettings({ remindersOn: v })}
          />
        </div>
        <div className={`divide-y ${settings.remindersOn ? "" : "opacity-50"}`}>
          {REMINDER_OPTIONS.map((o) => (
            <div key={o.minutes} className="flex items-center justify-between py-3">
              <label htmlFor={`rem-${o.minutes}`}>{o.label}</label>
              <Switch
                id={`rem-${o.minutes}`}
                disabled={!settings.remindersOn}
                checked={settings.offsets.includes(o.minutes)}
                onCheckedChange={(v) => toggleOffset(o.minutes, v)}
              />
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Aplica a todas las gestiones. Los avisos llegan mientras la app esté abierta en el
          teléfono.
        </p>
        <button
          type="button"
          onClick={askPermission}
          className="mt-3 h-10 w-full rounded-xl border text-sm font-semibold"
        >
          Permitir notificaciones en este teléfono
        </button>
      </Card>

      <Card title="Mensajes de WhatsApp">
        <label className="text-sm font-semibold" htmlFor="wa1">
          Para contactos por contactar
        </label>
        <textarea
          id="wa1"
          rows={3}
          value={settings.waTemplatePorContactar}
          onChange={(e) => actions.updateSettings({ waTemplatePorContactar: e.target.value })}
          className="mt-1 w-full rounded-xl border p-3 text-sm"
        />
        <label className="mt-3 block text-sm font-semibold" htmlFor="wa2">
          Para clientes activos
        </label>
        <textarea
          id="wa2"
          rows={3}
          value={settings.waTemplateActivo}
          onChange={(e) => actions.updateSettings({ waTemplateActivo: e.target.value })}
          className="mt-1 w-full rounded-xl border p-3 text-sm"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Usa {"{nombre}"} para insertar el nombre del cliente.
        </p>
      </Card>

      <Card title="Indicativo por defecto">
        <select
          aria-label="Indicativo por defecto"
          value={settings.defaultCountry}
          onChange={(e) => actions.updateSettings({ defaultCountry: e.target.value })}
          className="h-11 w-full rounded-xl border bg-card px-3"
        >
          {COUNTRY_CODES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
      </Card>

      <Card title="Datos de prueba">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              actions.loadDemo();
              toast.success("Datos de demostración cargados");
            }}
            className="h-10 flex-1 rounded-xl border text-sm font-semibold"
          >
            Cargar datos de demostración
          </button>
          <button
            type="button"
            disabled={!hasDemo}
            onClick={() => {
              actions.clearDemo();
              toast("Datos de demostración borrados");
            }}
            className="h-10 flex-1 rounded-xl border text-sm font-semibold text-destructive disabled:opacity-40"
          >
            Borrar datos de demostración
          </button>
        </div>
      </Card>
      <p className="text-center text-xs text-muted-foreground">
        Tus datos se guardan en tu cuenta y solo tú puedes verlos.
      </p>
      <button
        type="button"
        onClick={signOut}
        className="mx-auto block py-2 text-sm font-semibold text-muted-foreground underline"
      >
        Cerrar sesión
      </button>
    </div>
  );
}

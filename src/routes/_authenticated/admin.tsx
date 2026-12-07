import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAppState } from "@/lib/nexhom/store";
import { isPlanActive, planDaysLeft } from "@/lib/nexhom/rules";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Administrador · NEXHOM" },
      { name: "description", content: "Códigos de activación y usuarios de NEXHOM." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Administrador · NEXHOM" },
      { property: "og:description", content: "Códigos de activación y usuarios de NEXHOM." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

type Code = {
  id: string;
  code: string;
  days: number;
  note: string | null;
  is_used: boolean;
  used_by: string | null;
  used_at: string | null;
  created_at: string;
};
type UserRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  whatsapp: string | null;
  created_at: string;
  ends_at?: string | undefined;
  status?: string | undefined;
};

function AdminPage() {
  const { account } = useAppState();
  const [codes, setCodes] = useState<Code[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [days, setDays] = useState(30);
  const [note, setNote] = useState("");
  const [last, setLast] = useState("");
  const [payUrl, setPayUrl] = useState(account?.paymentUrl ?? "");
  const [salesWa, setSalesWa] = useState(account?.salesWhatsapp ?? "");

  const load = async () => {
    const [c, p, s] = await Promise.all([
      supabase.from("activation_codes").select("*").order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("id, full_name, email, whatsapp, created_at")
        .order("created_at", { ascending: false }),
      supabase.from("subscriptions").select("user_id, ends_at, status"),
    ]);
    setCodes((c.data ?? []) as Code[]);
    const subs = new Map((s.data ?? []).map((x) => [x.user_id, x]));
    setUsers(
      (p.data ?? []).map((u) => ({
        ...u,
        ends_at: subs.get(u.id)?.ends_at,
        status: subs.get(u.id)?.status,
      })),
    );
  };
  useEffect(() => {
    if (account?.isAdmin) void load();
  }, [account?.isAdmin]);

  if (!account?.isAdmin) {
    return (
      <div className="px-5 py-20 text-center">
        <p className="text-muted-foreground">Esta sección es solo para el administrador.</p>
        <Link to="/hoy" className="mt-4 inline-block font-semibold text-primary">
          Volver
        </Link>
      </div>
    );
  }

  const generate = async () => {
    const { data, error } = await supabase.rpc("admin_create_code", { _days: days, _note: note });
    if (error || !data) {
      toast.error("No se pudo generar el código");
      return;
    }
    setLast(data);
    setNote("");
    toast.success("Código generado");
    void load();
  };
  const copy = async (t: string) => {
    await navigator.clipboard.writeText(t);
    toast.success("Copiado");
  };
  const saveConfig = async () => {
    const { error } = await supabase
      .from("app_config")
      .update({
        payment_url: payUrl.trim() || null,
        sales_whatsapp: salesWa.replace(/\D/g, "") || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    toast[error ? "error" : "success"](error ? "No se pudo guardar" : "Configuración guardada");
  };
  const emailOf = (id: string | null) => users.find((u) => u.id === id)?.email ?? "—";

  return (
    <div className="space-y-4 px-4 pb-6 pt-5">
      <h1 className="page-heading font-display text-2xl font-bold">Panel de administrador</h1>

      <section className="rounded-2xl border bg-card p-4">
        <h2 className="section-heading mb-3 text-xs font-bold uppercase tracking-wider">
          Generar código
        </h2>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1" role="radiogroup">
          {[30, 90, 365].map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={days === d}
              onClick={() => setDays(d)}
              className={`h-10 rounded-lg text-sm font-semibold ${days === d ? "bg-card text-primary shadow-card" : "text-muted-foreground"}`}
            >
              {d} días
            </button>
          ))}
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Nota opcional (ej. cliente Juan)"
          className="mt-2 h-11 w-full rounded-xl border px-3 text-sm"
        />
        <button
          type="button"
          onClick={generate}
          className="mt-2 h-11 w-full rounded-xl bg-primary font-bold text-primary-foreground"
        >
          Generar código
        </button>
        {last && (
          <button
            type="button"
            onClick={() => copy(last)}
            className="mt-3 flex w-full items-center justify-between rounded-xl border-2 border-warning p-3 font-mono text-lg font-bold"
          >
            {last}
            <Copy className="size-5 text-warning-ink" />
          </button>
        )}
      </section>

      <section className="rounded-2xl border bg-card p-4">
        <h2 className="section-heading mb-3 text-xs font-bold uppercase tracking-wider">
          Configuración de pagos
        </h2>
        <label className="block text-sm font-semibold">
          URL de “Pagar en línea”
          <input
            value={payUrl}
            onChange={(e) => setPayUrl(e.target.value)}
            placeholder="https://…"
            className="mt-1 h-11 w-full rounded-xl border px-3 text-sm"
          />
        </label>
        <label className="mt-2 block text-sm font-semibold">
          WhatsApp de activación
          <input
            value={salesWa}
            onChange={(e) => setSalesWa(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border px-3 font-mono text-sm"
          />
        </label>
        <button
          type="button"
          onClick={saveConfig}
          className="mt-2 h-10 w-full rounded-xl border-2 border-primary text-sm font-bold text-primary"
        >
          Guardar
        </button>
      </section>

      <section className="rounded-2xl border bg-card p-4">
        <h2 className="section-heading mb-3 text-xs font-bold uppercase tracking-wider">
          Códigos ({codes.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                {["Código", "Días", "Nota", "Estado", "Usado por", ""].map((h) => (
                  <th key={h} className="py-2 pr-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {codes.map((c) => (
                <tr key={c.id} className="border-t">
                  <td className="py-2 pr-2 font-mono font-semibold">{c.code}</td>
                  <td className="pr-2">{c.days}</td>
                  <td className="pr-2">{c.note ?? ""}</td>
                  <td className="pr-2">
                    {c.is_used ? (
                      <span className="text-muted-foreground">Usado</span>
                    ) : (
                      <span className="font-semibold text-warning-ink">Disponible</span>
                    )}
                  </td>
                  <td className="pr-2">{c.is_used ? emailOf(c.used_by) : ""}</td>
                  <td>
                    <button
                      type="button"
                      onClick={() => copy(c.code)}
                      aria-label={`Copiar ${c.code}`}
                    >
                      <Copy className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-4">
        <h2 className="section-heading mb-3 text-xs font-bold uppercase tracking-wider">
          Usuarios ({users.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                {["Nombre", "Correo", "WhatsApp", "Plan", "Vigencia"].map((h) => (
                  <th key={h} className="py-2 pr-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const active = isPlanActive(u.ends_at);
                return (
                  <tr key={u.id} className="border-t">
                    <td className="py-2 pr-2 font-semibold">{u.full_name ?? ""}</td>
                    <td className="pr-2">{u.email}</td>
                    <td className="pr-2">{u.whatsapp}</td>
                    <td className="pr-2">
                      {!active ? (
                        <span className="text-destructive">Vencido</span>
                      ) : u.status === "pro" ? (
                        "Pro"
                      ) : (
                        "Prueba"
                      )}
                    </td>
                    <td className="pr-2">
                      {u.ends_at
                        ? `${new Date(u.ends_at).toLocaleDateString("es-CO")} (${planDaysLeft(u.ends_at)} d)`
                        : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/nexhom/supabase";
import { useAppState } from "@/lib/nexhom/store";
import { isPlanActive, planDaysLeft } from "@/lib/nexhom/rules";

export const Route = createFileRoute("/_authenticated/admin")({ component: AdminPage });

type UserRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  whatsapp: string | null;
  created_at: string;
  ends_at: string | null;
  status: string | null;
  plan: string | null;
};

function AdminPage() {
  const { account } = useAppState();
  const [users, setUsers] = useState<UserRow[]>([]);
  useEffect(() => {
    if (!account?.isAdmin) return;
    void (async () => {
      const [profiles, subs] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, email, whatsapp, created_at")
          .order("created_at", { ascending: false }),
        supabase.from("subscriptions").select("*"),
      ]);
      if (profiles.error || subs.error) return;
      const subsWithPlan = subs.data as unknown as Array<{
        user_id: string;
        ends_at: string;
        status: string;
        plan: string | null;
      }>;
      const byUser = new Map(subsWithPlan.map((s) => [s.user_id, s]));
      setUsers(
        (profiles.data ?? []).map((p) => ({
          ...p,
          ends_at: byUser.get(p.id)?.ends_at ?? null,
          status: byUser.get(p.id)?.status ?? null,
          plan: byUser.get(p.id)?.plan ?? null,
        })),
      );
    })();
  }, [account?.isAdmin]);

  if (!account?.isAdmin)
    return (
      <div className="px-5 py-20 text-center">
        <p className="text-muted-foreground">Esta sección es solo para el administrador.</p>
        <Link to="/hoy" className="mt-4 inline-block font-semibold text-primary">
          Volver
        </Link>
      </div>
    );

  return (
    <div className="space-y-4 px-4 pb-6 pt-5">
      <h1 className="page-heading font-display text-2xl font-bold">Panel de administrador</h1>
      <p className="text-sm text-muted-foreground">
        Los pagos se activan exclusivamente con avisos verificados de Hotmart.
      </p>
      <section className="rounded-2xl border bg-card p-4">
        <h2 className="section-heading mb-3 text-xs font-bold uppercase tracking-wider">
          Cuentas ({users.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-xs">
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
                const active = isPlanActive(u.ends_at ?? undefined);
                return (
                  <tr key={u.id} className="border-t">
                    <td className="py-2 pr-2 font-semibold">{u.full_name ?? ""}</td>
                    <td className="pr-2">{u.email}</td>
                    <td className="pr-2">{u.whatsapp}</td>
                    <td className="pr-2">
                      {!active ? (
                        <span className="text-destructive">Vencido</span>
                      ) : u.status === "trial" ? (
                        "Prueba"
                      ) : (
                        (u.plan ?? "Activo")
                      )}
                    </td>
                    <td className="pr-2">
                      {u.ends_at
                        ? `${new Date(u.ends_at).toLocaleDateString("es-CO", { timeZone: "America/Bogota" })} (${planDaysLeft(u.ends_at)} d)`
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

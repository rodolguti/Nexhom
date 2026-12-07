import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { actions, useAppState } from "@/lib/nexhom/store";
import { isPlanActive, planDaysLeft } from "@/lib/nexhom/rules";

export const PLANS = [
  { id: "mensual", name: "Plan Mensual", price: "$ 11.900 COP / mes", days: 30 },
  { id: "anual", name: "Plan Anual", price: "$ 120.000 COP / año", days: 365 },
];

export function PlanCard() {
  const { account } = useAppState();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  if (!account) return null;
  const active = isPlanActive(account.planEndsAt);
  const days = planDaysLeft(account.planEndsAt);
  const until = new Date(account.planEndsAt).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const waMsg = encodeURIComponent(
    `Hola, quiero activar NEXHOM Pro. Mi correo de cuenta es ${account.email}`,
  );

  const redeem = async () => {
    if (!/^NXH-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(code.trim())) {
      toast.error("El código debe tener el formato NXH-XXXX-XXXX");
      return;
    }
    setBusy(true);
    const { error } = await supabase.rpc("redeem_code", { _code: code.trim().toUpperCase() });
    setBusy(false);
    if (error) {
      toast.error(error.message || "No se pudo activar");
      return;
    }
    setCode("");
    toast.success("¡Cuenta activada!");
    await actions.refreshAccount();
  };

  return (
    <section id="mi-plan" className="rounded-2xl border bg-card p-4">
      <h2 className="section-heading mb-3 text-xs font-bold uppercase tracking-wider">Mi plan</h2>
      <div
        className={`rounded-xl p-3 ${active ? "border border-warning bg-warning/10" : "bg-destructive/10"}`}
      >
        <p className="font-bold">
          {!active
            ? "Tu plan venció"
            : account.planStatus === "trial"
              ? `Prueba gratuita activa — Te quedan ${days} día${days === 1 ? "" : "s"}`
              : `Plan NEXHOM Pro Activo — Válido hasta ${until}`}
        </p>
        {!active && (
          <p className="text-sm">
            Puedes consultar tus datos, pero para crear clientes, gestiones o exportar reportes
            debes activar un plan.
          </p>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {PLANS.map((p) => (
          <div key={p.id} className="rounded-xl border p-3">
            <p className="text-sm font-bold">{p.name}</p>
            <p className="text-xs text-muted-foreground">{p.price}</p>
            <p className="text-[11px] text-warning-ink">{p.days} días</p>
          </div>
        ))}
      </div>
      <div className="mt-3 space-y-2">
        {account.paymentUrl && (
          <a
            href={account.paymentUrl}
            target="_blank"
            rel="noreferrer"
            className="flex h-11 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground"
          >
            Pagar en línea
          </a>
        )}
        {account.salesWhatsapp && (
          <a
            href={`https://wa.me/${account.salesWhatsapp}?text=${waMsg}`}
            target="_blank"
            rel="noreferrer"
            className="flex h-11 items-center justify-center rounded-xl bg-success text-sm font-bold text-success-foreground"
          >
            Solicitar activación por WhatsApp
          </a>
        )}
      </div>
      <label htmlFor="act-code" className="mt-4 block text-sm font-semibold">
        Código de activación
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id="act-code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="NXH-XXXX-XXXX"
          className="h-11 min-w-0 flex-1 rounded-xl border bg-card px-3 font-mono uppercase"
        />
        <button
          type="button"
          disabled={busy}
          onClick={redeem}
          className="h-11 shrink-0 rounded-xl border-2 border-primary px-4 text-sm font-bold text-primary disabled:opacity-50"
        >
          Activar Cuenta
        </button>
      </div>
    </section>
  );
}

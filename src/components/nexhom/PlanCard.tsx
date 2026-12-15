import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/nexhom/supabase";
import { actions, useAppState } from "@/lib/nexhom/store";
import { isPlanActive, planDaysLeft } from "@/lib/nexhom/rules";

export const PLANS: Array<{
  id: string;
  plan: string;
  name: string;
  price: string;
  period: string;
  recommended?: boolean;
  adminOnly?: boolean;
}> = [
  { id: "bzc54gnv", plan: "mensual", name: "Mensual", price: "$ 18.900 COP", period: "por mes" },
  {
    id: "9c5mke93",
    plan: "trimestral",
    name: "Trimestral",
    price: "$ 54.900 COP",
    period: "cada 3 meses",
  },
  {
    id: "wmrikjhu",
    plan: "anual",
    name: "Anual",
    price: "$ 199.900 COP",
    period: "por año",
    recommended: true,
  },
  {
    id: "hnaibcip",
    plan: "gratuito",
    name: "Gratuito · prueba de pago",
    price: "$ 1 COP",
    period: "pago único para pruebas",
    adminOnly: true,
  },
] as const;

const pendingKey = (uid: string) => `nexhom-hotmart-pending:${uid}`;

export function PlanCard() {
  const { account } = useAppState();
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [paymentPending, setPaymentPending] = useState(false);
  const [claimBusy, setClaimBusy] = useState(false);
  const accountUserId = account?.userId;
  const active = isPlanActive(account?.planEndsAt);
  const days = account ? planDaysLeft(account.planEndsAt) : 0;
  const date = (value?: string | null) =>
    value
      ? new Date(value).toLocaleDateString("es-CO", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "America/Bogota",
        })
      : null;
  const activePlan = active && account?.planStatus !== "trial" ? account?.plan : undefined;
  useEffect(() => {
    if (!accountUserId) return;
    if (new URLSearchParams(window.location.search).get("hotmart") === "verify") {
      history.replaceState({}, "", window.location.pathname);
      setClaimBusy(true);
      void supabase.functions
        .invoke("claim-hotmart-purchase", { body: {} })
        .then(async ({ data, error }) => {
          setClaimBusy(false);
          if (error) toast.error("No se pudo verificar la compra. Inténtalo de nuevo más tarde.");
          else if (data?.claimed) {
            toast.success("Compra verificada. Tu plan ya está activo.");
            localStorage.removeItem(pendingKey(accountUserId));
            await actions.refreshAccount();
          } else toast("No encontramos una compra pendiente asociada a este correo.");
        });
    }
    const key = pendingKey(accountUserId);
    const until = Number(localStorage.getItem(key) || 0);
    if (!until || until < Date.now() || activePlan) {
      localStorage.removeItem(key);
      setPaymentPending(false);
      return;
    }
    setPaymentPending(true);
    const timer = window.setInterval(() => {
      if (Date.now() > until) {
        window.clearInterval(timer);
        localStorage.removeItem(key);
        setPaymentPending(false);
        return;
      }
      void actions.refreshAccount();
    }, 8_000);
    return () => window.clearInterval(timer);
  }, [accountUserId, account?.planStatus, account?.planEndsAt, activePlan]);
  if (!account) return null;
  const checkout = async (offer: string) => {
    const popup = window.open("about:blank", "_blank");
    if (!popup) {
      toast.error("Permite las ventanas emergentes para abrir el pago.");
      return;
    }
    setBusyPlan(offer);
    const { data, error } = await supabase.functions.invoke("create-hotmart-checkout", {
      body: { plan: offer },
    });
    setBusyPlan(null);
    if (error || !data?.url) {
      popup.close();
      toast.error("No fue posible abrir el pago. Inténtalo de nuevo.");
      return;
    }
    localStorage.setItem(pendingKey(account.userId), String(Date.now() + 15 * 60_000));
    setPaymentPending(true);
    popup.location.href = data.url;
  };

  const requestVerification = async () => {
    if (!account.email) return;
    setClaimBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: account.email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}/ajustes?hotmart=verify`,
      },
    });
    setClaimBusy(false);
    if (error)
      toast.error("No pudimos enviar el correo. Verifica la configuración de correo de Supabase.");
    else toast.success("Revisa tu correo para confirmar la compra y asignarla a esta cuenta.");
  };

  return (
    <section id="mi-plan" className="rounded-2xl border bg-card p-4">
      <h2 className="section-heading mb-3 text-xs font-bold uppercase tracking-wider">
        Mi cuenta y plan
      </h2>
      <p className="mb-3 text-sm">
        <span className="font-semibold">Cuenta:</span> {account.email}
      </p>
      <div
        className={`rounded-xl p-3 ${active ? "border border-warning bg-warning/10" : "bg-destructive/10"}`}
      >
        <p className="font-bold">
          {!active
            ? "Plan vencido"
            : account.planStatus === "trial"
              ? `Prueba gratuita · ${days} día${days === 1 ? "" : "s"} restante${days === 1 ? "" : "s"}`
              : `Plan ${account.plan ?? "NEXHAB"} activo`}
        </p>
        {account.planStatus === "trial" && account.trialStartedAt && account.trialEndsAt && (
          <p className="mt-1 text-sm">
            Prueba del {date(account.trialStartedAt)} al {date(account.trialEndsAt)}. Elige un plan
            cuando quieras continuar.
          </p>
        )}
        {activePlan && (
          <p className="mt-1 text-sm">
            Vigente hasta {date(account.planEndsAt)}
            {account.firstChargeAt ? ` · primer cobro ${date(account.firstChargeAt)}` : ""}.
          </p>
        )}
        {!active && (
          <p className="mt-1 text-sm">
            Puedes iniciar sesión y ver los nombres de tus contactos. Activa un plan para abrir su
            información completa o crear nuevos registros.
          </p>
        )}
      </div>
      {paymentPending && (
        <p role="status" className="mt-3 rounded-xl bg-secondary p-3 text-sm font-semibold">
          Estamos confirmando tu pago
        </p>
      )}
      <p className="mt-4 text-sm font-semibold">
        Todos los planes incluyen contactos, inmuebles, gestiones e informes sin límite de uso.
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Prueba de 30 días desde la app. Los pagos se procesan en Hotmart. Los planes no incluyen una
        prueba adicional.
      </p>
      <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-3">
        {PLANS.filter((p) => !p.adminOnly || account.isAdmin).map((p) => {
          const current = activePlan === p.plan;
          return (
            <article
              key={p.id}
              className={`flex flex-col rounded-xl border p-3 ${p.recommended ? "border-warning ring-1 ring-warning" : ""}`}
            >
              {p.recommended && (
                <span className="mb-1 text-[11px] font-bold uppercase text-warning-ink">
                  Recomendado
                </span>
              )}
              <p className="font-bold">
                {p.name}
                {current ? " · Actual" : ""}
              </p>
              <p className="mt-1 text-lg font-bold">{p.price}</p>
              <p className="text-xs text-muted-foreground">{p.period}</p>
              {p.adminOnly && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Opción de prueba visible solo para administración. Al aprobarse, activa 30 días.
                </p>
              )}
              {p.adminOnly || (!current && !activePlan) ? (
                <button
                  type="button"
                  disabled={!!busyPlan}
                  onClick={() => void checkout(p.id)}
                  className="mt-3 h-10 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground disabled:opacity-50"
                >
                  {busyPlan === p.id ? "Abriendo Hotmart…" : `Elegir ${p.name}`}
                </button>
              ) : null}
              {!p.adminOnly && !current && activePlan && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Para cambiar, cancela el plan actual en Hotmart y elige otro cuando termine su
                  vigencia.
                </p>
              )}
            </article>
          );
        })}
      </div>
      <div className="mt-4 rounded-xl border p-3">
        <p className="text-sm">
          ¿Pagaste con un correo diferente o la compra no se vinculó automáticamente?
        </p>
        <button
          type="button"
          disabled={claimBusy}
          onClick={() => void requestVerification()}
          className="mt-2 h-10 w-full rounded-xl border-2 border-primary text-sm font-bold text-primary disabled:opacity-50"
        >
          {claimBusy ? "Enviando…" : "Verificar compra por correo"}
        </button>
      </div>
      <div className="mt-4 space-y-2 border-t pt-3 text-sm">
        <p>
          Cancelas cuando quieras desde tu cuenta de Hotmart, en{" "}
          <a
            className="font-semibold text-primary underline"
            href="https://consumer.hotmart.com"
            target="_blank"
            rel="noreferrer"
          >
            Mis compras
          </a>
          .
        </p>
        <p className="flex gap-4">
          <a className="text-primary underline" href="/terminos">
            Términos
          </a>
          <a className="text-primary underline" href="/privacidad">
            Privacidad
          </a>
        </p>
        <p className="text-muted-foreground">
          Soporte:{" "}
          <a className="text-primary underline" href="mailto:nexhab-soporte@hotmail.com">
            nexhab-soporte@hotmail.com
          </a>
        </p>
      </div>
    </section>
  );
}

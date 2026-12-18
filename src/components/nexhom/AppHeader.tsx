import { Link } from "@tanstack/react-router";
import { useAppState } from "@/lib/nexhom/store";
import { isPlanActive, planDaysLeft } from "@/lib/nexhom/rules";

export function AppHeader() {
  const { account } = useAppState();
  const active = isPlanActive(account?.planEndsAt);
  const days = account ? planDaysLeft(account.planEndsAt) : 0;
  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
      <div className="flex h-14 items-center justify-between px-4">
        <Link to="/hoy" aria-label="NEXHAB inicio">
          <img
            src="/nexhom-logo-light.jpeg"
            alt="NEXHAB · Agenda comercial inmobiliaria"
            className="brand-logo-light h-9 w-36 object-cover"
          />
          <img
            src="/nexhom-logo-dark.jpeg"
            alt="NEXHAB · Agenda comercial inmobiliaria"
            className="brand-logo-dark h-9 w-36 object-cover"
          />
        </Link>
        {account && account.planStatus === "trial" && active && (
          <Link
            to="/ajustes"
            className="rounded-full border border-warning px-2.5 py-1 text-[11px] font-semibold text-warning-ink"
          >
            Prueba: {days} día{days === 1 ? "" : "s"}
          </Link>
        )}
        {account && (
          <Link
            to="/ajustes"
            aria-label="Mi cuenta y perfil"
            className="ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#D4AF37] bg-primary font-bold text-primary-foreground"
          >
            {(account.fullName || account.email || "U").trim().charAt(0).toLocaleUpperCase("es-CO")}
          </Link>
        )}
      </div>
      {account && !active && (
        <Link
          to="/ajustes"
          className="block bg-warning px-4 py-2 text-center text-xs font-bold text-warning-foreground"
        >
          Tu plan venció · Puedes consultar tus datos. Toca aquí para activar NEXHAB Pro.
        </Link>
      )}
    </header>
  );
}

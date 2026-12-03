import { Link } from "@tanstack/react-router";
import logo from "@/assets/nexhom_logo.png.asset.json";
import { useAppState } from "@/lib/nexhom/store";
import { isPlanActive, planDaysLeft } from "@/lib/nexhom/rules";

export function AppHeader() {
  const { account } = useAppState();
  const active = isPlanActive(account?.planEndsAt);
  const days = account ? planDaysLeft(account.planEndsAt) : 0;
  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
      <div className="flex h-14 items-center justify-between px-4">
        <Link to="/hoy" aria-label="NEXHOM inicio">
          <img src={logo.url} alt="NEXHOM" className="h-7 w-auto" />
        </Link>
        {account && account.planStatus === "trial" && active && (
          <Link to="/ajustes" className="rounded-full border border-warning px-2.5 py-1 text-[11px] font-semibold text-warning-ink">
            Prueba: {days} día{days === 1 ? "" : "s"}
          </Link>
        )}
      </div>
      {account && !active && (
        <Link to="/ajustes" className="block bg-warning px-4 py-2 text-center text-xs font-bold text-warning-foreground">
          Tu plan venció · Puedes consultar tus datos. Toca aquí para activar NEXHOM Pro.
        </Link>
      )}
    </header>
  );
}

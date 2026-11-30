import { Link } from "@tanstack/react-router";
import { CalendarClock, Plus, Settings, Users } from "lucide-react";
import { openQuickCapture } from "./QuickCapture";

const item = "flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-semibold text-muted-foreground";
const active = { className: "text-primary" };

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex max-w-md items-end px-2">
        <Link to="/" className={item} activeProps={active} activeOptions={{ exact: true }}>
          <CalendarClock className="size-6" />Hoy
        </Link>
        <Link to="/directorio" className={item} activeProps={active}>
          <Users className="size-6" />Directorio
        </Link>
        <div className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={openQuickCapture}
            aria-label="Captura rápida"
            className="-mt-6 grid size-16 place-items-center rounded-full bg-success text-success-foreground shadow-fab ring-4 ring-background"
          >
            <Plus className="size-8" strokeWidth={2.5} />
          </button>
        </div>
        <Link to="/ajustes" className={item} activeProps={active}>
          <Settings className="size-6" />Ajustes
        </Link>
      </div>
    </nav>
  );
}

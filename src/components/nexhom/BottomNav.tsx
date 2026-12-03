import { Link } from "@tanstack/react-router";
import { BarChart3, CalendarClock, Plus, Settings, Users } from "lucide-react";
import { openQuickCapture } from "./QuickCapture";

const item = "flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-semibold text-muted-foreground";
const active = { className: "text-primary" };

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-md items-end px-1">
        <Link to="/hoy" className={item} activeProps={active}><CalendarClock className="size-6" />Hoy</Link>
        <Link to="/directorio" className={item} activeProps={active}><Users className="size-6" />Directorio</Link>
        <div className="flex flex-1 justify-center">
          <button type="button" onClick={openQuickCapture} aria-label="Captura rápida"
            className="-mt-6 grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-fab ring-4 ring-card">
            <Plus className="size-8" strokeWidth={2.5} />
          </button>
        </div>
        <Link to="/reportes" className={item} activeProps={active}><BarChart3 className="size-6" />Reportes</Link>
        <Link to="/ajustes" className={item} activeProps={active}><Settings className="size-6" />Ajustes</Link>
      </div>
    </nav>
  );
}

import { Link } from "@tanstack/react-router";
import { Home, Plus } from "lucide-react";
import { openQuickCapture } from "./QuickCapture";

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-md items-center justify-between px-8 py-2">
        <Link to="/hoy" className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-primary"><Home className="size-5" />Inicio / Menú</Link>
        <button type="button" onClick={openQuickCapture} aria-label="Captura rápida"
          className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-fab">
          <Plus className="size-8" strokeWidth={2.5} />
        </button>
      </div>
    </nav>
  );
}

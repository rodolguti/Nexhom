import { Link } from "@tanstack/react-router";
import { Home } from "lucide-react";

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-md items-center justify-center px-8 py-2">
        <Link
          to="/hoy"
          className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-primary"
        >
          <Home className="size-5" />
          Inicio / Menú
        </Link>
      </div>
    </nav>
  );
}

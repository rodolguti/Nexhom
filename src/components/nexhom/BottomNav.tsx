import { Link } from "@tanstack/react-router";
import { BarChart3, CircleHelp, Home, Plus, Users } from "lucide-react";
import { openQuickCapture } from "./QuickCapture";

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-md grid-cols-5 items-center px-2 py-1.5">
        {[
          { to: "/hoy", label: "Inicio", Icon: Home },
          { to: "/directorio", label: "Directorio", Icon: Users },
          { to: "/reportes", label: "Reportes", Icon: BarChart3 },
          { to: "https://wa.me/573156123974", label: "Preguntas", Icon: CircleHelp },
        ].map(({ to, label, Icon }) =>
          to.startsWith("https://") ? (
            <a
              key={label}
              href={to}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-11 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted-foreground"
            >
              <Icon className="size-5" />
              {label}
            </a>
          ) : (
            <Link
              key={label}
              to={to}
              className="flex min-h-11 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted-foreground"
            >
              <Icon className="size-5" />
              {label}
            </Link>
          ),
        )}
        <button
          type="button"
          onClick={openQuickCapture}
          className="flex min-h-11 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted-foreground"
        >
          <Plus className="size-5" />
          Captura
        </button>
      </div>
    </nav>
  );
}

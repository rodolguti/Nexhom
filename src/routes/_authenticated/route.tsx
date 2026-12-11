import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/lib/nexhom/supabase";
import { actions, loadForUser, useAppState } from "@/lib/nexhom/store";
import { BottomNav } from "@/components/nexhom/BottomNav";
import { QuickCapture } from "@/components/nexhom/QuickCapture";
import { ReminderRunner } from "@/components/nexhom/ReminderRunner";
import { AppHeader } from "@/components/nexhom/AppHeader";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { userId: data.user.id };
  },
  component: Layout,
});

function Layout() {
  const { userId } = Route.useRouteContext();
  const { ready, loadError, settings, account } = useAppState();
  const accountPlanEndsAt = account?.planEndsAt;
  useEffect(() => {
    void loadForUser(userId);
  }, [userId]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", settings.theme === "dark");
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeColor) themeColor.content = settings.theme === "dark" ? "#0B0F17" : "#FFFFFF";
  }, [settings.theme]);
  useEffect(() => {
    if (!accountPlanEndsAt) return;
    let timer: number;
    const refreshAtExpiry = () => {
      const remaining = new Date(accountPlanEndsAt).getTime() - Date.now();
      if (remaining <= 0) void actions.refreshAccount();
      else timer = window.setTimeout(refreshAtExpiry, Math.min(remaining, 60_000));
    };
    refreshAtExpiry();
    return () => window.clearTimeout(timer);
  }, [userId, accountPlanEndsAt]);

  return (
    <>
      <div className="mx-auto min-h-screen max-w-md bg-background pb-28 sm:border-x">
        <AppHeader />
        {loadError ? (
          <div className="px-6 py-20 text-center">
            <p className="text-sm text-muted-foreground">No se pudieron cargar tus datos.</p>
            <button
              type="button"
              onClick={() => void loadForUser(userId, true)}
              className="mt-4 h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
            >
              Reintentar
            </button>
          </div>
        ) : ready ? (
          <Outlet />
        ) : (
          <p className="py-20 text-center text-sm text-muted-foreground">Cargando tu agenda…</p>
        )}
      </div>
      <BottomNav />
      <QuickCapture />
      <ReminderRunner />
    </>
  );
}

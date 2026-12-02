import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { loadForUser, useAppState } from "@/lib/nexhom/store";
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
  const { ready } = useAppState();
  useEffect(() => {
    void loadForUser(userId);
  }, [userId]);

  return (
    <>
      <div className="mx-auto min-h-screen max-w-md bg-background pb-28 sm:border-x">
        <AppHeader />
        {ready ? <Outlet /> : <p className="py-20 text-center text-sm text-muted-foreground">Cargando tu agenda…</p>}
      </div>
      <BottomNav />
      <QuickCapture />
      <ReminderRunner />
    </>
  );
}

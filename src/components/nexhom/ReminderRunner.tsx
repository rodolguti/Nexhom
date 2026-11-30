import { useEffect } from "react";
import { toast } from "sonner";
import { useAppState } from "@/lib/nexhom/store";
import { dueReminders, nextAction } from "@/lib/nexhom/rules";

const FIRED = "nexhom:fired";

/** Checks scheduled follow-ups while the app is open and alerts per the global settings. */
export function ReminderRunner() {
  const { contacts, settings } = useAppState();
  useEffect(() => {
    const check = () => {
      let fired: Record<string, true> = {};
      try {
        fired = JSON.parse(localStorage.getItem(FIRED) ?? "{}") as Record<string, true>;
      } catch {
        fired = {};
      }
      const now = new Date();
      for (const c of contacts) {
        if (c.status === "descartado") continue;
        const na = nextAction(c);
        if (!na) continue;
        for (const m of dueReminders(new Date(na.at), now, settings.offsets, settings.remindersOn)) {
          const key = `${c.id}|${na.at}|${m}`;
          if (fired[key]) continue;
          fired[key] = true;
          const who = c.name || `+${c.countryCode} ${c.phone}`;
          const when = m === 0 ? "ahora" : m >= 60 ? `en ${m / 60} h` : `en ${m} min`;
          const body = `${who} · ${when}${na.detail ? ` — ${na.detail}` : ""}`;
          toast(`Recordatorio: ${body}`);
          if ("Notification" in window && Notification.permission === "granted") {
            try {
              new Notification("NEXHOM", { body });
            } catch {
              /* some mobile browsers only allow SW notifications */
            }
          }
        }
      }
      localStorage.setItem(FIRED, JSON.stringify(fired));
    };
    check();
    const t = window.setInterval(check, 30_000);
    return () => window.clearInterval(t);
  }, [contacts, settings]);
  return null;
}

import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { Account, AppState, Contact, LogEntry, Settings } from "./types";
import { buildDemoContacts } from "./demo";
import { isPlanActive, phoneKeys } from "./rules";

export const DEFAULT_SETTINGS: Settings = {
  remindersOn: true,
  offsets: [60, 15],
  defaultCountry: "57",
  waTemplatePorContactar:
    "Hola, soy tu asesor inmobiliario de NEXHOM. ¿Tienes un minuto para hablar sobre tu inmueble?",
  waTemplateActivo: "Hola {nombre}, te escribo para darle seguimiento a nuestra gestión.",
};

const EMPTY: AppState = { contacts: [], settings: DEFAULT_SETTINGS, account: null, ready: false };

let state: AppState = EMPTY;
const listeners = new Set<() => void>();
let loadingFor: string | null = null;

function emit(next: AppState) {
  state = next;
  listeners.forEach((l) => l());
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => EMPTY,
  );
}

export function uid(): string {
  return crypto.randomUUID();
}
const now = () => new Date().toISOString();

/** Loads everything for the signed-in user. Safe to call repeatedly. */
export async function loadForUser(userId: string, force = false) {
  if (!force && (loadingFor === userId || (state.ready && state.account?.userId === userId))) return;
  loadingFor = userId;
  const [contactsR, profileR, subR, roleR, cfgR] = await Promise.all([
    supabase.from("contacts").select("data").order("created_at", { ascending: false }),
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("subscriptions").select("*").eq("user_id", userId).maybeSingle(),
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.from("app_config").select("payment_url, sales_whatsapp").eq("id", 1).maybeSingle(),
  ]);
  loadingFor = null;
  if (contactsR.error) toast.error("No se pudieron cargar tus contactos");
  const p = profileR.data;
  const account: Account = {
    userId,
    email: p?.email ?? "",
    fullName: p?.full_name ?? "",
    whatsapp: p?.whatsapp ?? "",
    planStatus: subR.data?.status ?? "trial",
    planEndsAt: subR.data?.ends_at ?? new Date(0).toISOString(),
    isAdmin: roleR.data === true,
    paymentUrl: cfgR.data?.payment_url ?? "",
    salesWhatsapp: cfgR.data?.sales_whatsapp ?? "",
  };
  emit({
    contacts: (contactsR.data ?? []).map((r) => r.data as unknown as Contact),
    settings: { ...DEFAULT_SETTINGS, ...((p?.settings as Partial<Settings> | null) ?? {}) },
    account,
    ready: true,
  });
}

export function resetStore() {
  loadingFor = null;
  emit(EMPTY);
}

export function canWrite(): boolean {
  return isPlanActive(state.account?.planEndsAt);
}

function guard(): boolean {
  if (canWrite()) return true;
  toast.error("Tu plan venció. Actívalo en Ajustes → Mi plan para seguir creando.");
  return false;
}

async function persist(c: Contact) {
  if (!state.account) return;
  const { error } = await supabase.from("contacts").upsert({
    id: c.id,
    user_id: state.account.userId,
    data: c as unknown as NonNullable<Json>,
    phones: phoneKeys(c),
    updated_at: c.updatedAt,
  });
  if (error) {
    toast.error("No se pudo guardar. Revisa tu conexión o tu plan.");
    void loadForUser(state.account.userId, true);
  }
}

function replace(c: Contact) {
  emit({ ...state, contacts: state.contacts.map((x) => (x.id === c.id ? c : x)) });
  void persist(c);
}

export const actions = {
  addContact(input: { countryCode: string; phone: string; note?: string }): string | null {
    if (!guard()) return null;
    const c: Contact = {
      id: uid(),
      createdAt: now(),
      updatedAt: now(),
      countryCode: input.countryCode,
      phone: input.phone,
      note: input.note || undefined,
      status: "por_contactar",
      linkedOwnerIds: [],
      logs: [],
    };
    emit({ ...state, contacts: [c, ...state.contacts] });
    void persist(c);
    return c.id;
  },
  updateContact(id: string, patch: Partial<Contact>): boolean {
    if (!guard()) return false;
    const c = state.contacts.find((x) => x.id === id);
    if (!c) return false;
    replace({ ...c, ...patch, updatedAt: now() });
    return true;
  },
  addLog(id: string, entry: Omit<LogEntry, "id" | "createdAt">): boolean {
    if (!guard()) return false;
    const c = state.contacts.find((x) => x.id === id);
    if (!c) return false;
    const log: LogEntry = { ...entry, id: uid(), createdAt: now() };
    replace({ ...c, logs: [log, ...c.logs], updatedAt: now() });
    return true;
  },
  async deleteContact(id: string) {
    const affected = state.contacts.filter((c) => c.linkedOwnerIds.includes(id));
    emit({
      ...state,
      contacts: state.contacts
        .filter((c) => c.id !== id)
        .map((c) => (c.linkedOwnerIds.includes(id) ? { ...c, linkedOwnerIds: c.linkedOwnerIds.filter((x) => x !== id) } : c)),
    });
    await supabase.from("contacts").delete().eq("id", id);
    if (canWrite()) affected.forEach((c) => { const u = state.contacts.find((x) => x.id === c.id); if (u) void persist(u); });
  },
  async updateSettings(patch: Partial<Settings>) {
    const settings = { ...state.settings, ...patch };
    emit({ ...state, settings });
    if (state.account) {
      await supabase.from("profiles").update({ settings: settings as unknown as Json }).eq("id", state.account.userId);
    }
  },
  loadDemo() {
    if (!guard()) return;
    const demo = buildDemoContacts().map((c) => ({ ...c }));
    // demo ids must be uuids for the table
    const map = new Map(demo.map((c) => [c.id, uid()]));
    const fixed = demo.map((c) => ({
      ...c,
      id: map.get(c.id)!,
      linkedOwnerIds: c.linkedOwnerIds.map((x) => map.get(x) ?? x),
      linkedPropertyIds: (c.linkedPropertyIds ?? []).map((x) => x.replace(/^demo-owner-\d/, (m) => map.get(m) ?? m)),
      properties: c.properties?.map((p) => ({ ...p, id: p.id.replace(/^demo-owner-\d/, (m) => map.get(m) ?? m) })),
    }));
    emit({ ...state, contacts: [...fixed, ...state.contacts] });
    fixed.forEach((c) => void persist(c));
  },
  async clearDemo() {
    const ids = state.contacts.filter((c) => c.isDemo).map((c) => c.id);
    emit({ ...state, contacts: state.contacts.filter((c) => !c.isDemo) });
    if (ids.length) await supabase.from("contacts").delete().in("id", ids);
  },
  async refreshAccount() {
    if (state.account) await loadForUser(state.account.userId, true);
  },
};

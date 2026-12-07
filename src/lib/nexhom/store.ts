import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { Account, AppState, Contact, LogEntry, Settings } from "./types";
import { buildDemoContacts } from "./demo";
import {
  canSaveQuickCapture,
  contactProperties,
  isPlanActive,
  parseStoredContact,
  phoneKeys,
} from "./rules";

export const DEFAULT_SETTINGS: Settings = {
  remindersOn: true,
  offsets: [60, 15],
  defaultCountry: "57",
  waTemplatePorContactar:
    "Hola, soy tu asesor inmobiliario de NEXHOM. ¿Tienes un minuto para hablar sobre tu inmueble?",
  waTemplateActivo: "Hola {nombre}, te escribo para darle seguimiento a nuestra gestión.",
  theme: "light",
};

const EMPTY: AppState = { contacts: [], settings: DEFAULT_SETTINGS, account: null, ready: false };

let state: AppState = EMPTY;
const listeners = new Set<() => void>();
let loadingFor: string | null = null;
let loadSequence = 0;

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
  if (!force && (loadingFor === userId || (state.ready && state.account?.userId === userId)))
    return;
  if (state.account?.userId !== userId) emit({ ...EMPTY, settings: DEFAULT_SETTINGS });
  loadingFor = userId;
  const sequence = ++loadSequence;
  const results = await Promise.all([
    supabase.from("contacts").select("data").order("created_at", { ascending: false }),
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("subscriptions").select("*").eq("user_id", userId).maybeSingle(),
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("get_public_config").maybeSingle(),
  ]).catch(() => null);
  if (sequence !== loadSequence) return;
  if (!results) {
    loadingFor = null;
    toast.error("No se pudieron cargar todos tus datos. Intenta de nuevo.");
    emit({ ...EMPTY, loadError: "No pudimos cargar tus datos." });
    return;
  }
  const [contactsR, profileR, subR, roleR, cfgR] = results;
  loadingFor = null;
  if (contactsR.error || profileR.error || subR.error || roleR.error || cfgR.error) {
    toast.error("No se pudieron cargar todos tus datos. Intenta de nuevo.");
    emit({
      ...EMPTY,
      loadError: "No pudimos cargar tus datos.",
      account: state.account?.userId === userId ? state.account : null,
    });
    return;
  }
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
  const storedContacts = (contactsR.data ?? []).flatMap((r) => {
    const contact = parseStoredContact(r.data);
    return contact ? [contact] : [];
  });
  if (storedContacts.length !== (contactsR.data ?? []).length)
    toast.error("Algunos contactos tienen datos incompletos y no pudieron mostrarse.");
  emit({
    contacts: storedContacts,
    settings: {
      ...DEFAULT_SETTINGS,
      ...((p?.settings as Partial<Settings> | null) ?? {}),
      theme: (p?.settings as Partial<Settings> | null)?.theme === "dark" ? "dark" : "light",
    },
    account,
    ready: true,
  });
}

export function resetStore() {
  loadSequence++;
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

async function persist(c: Contact, userId = state.account?.userId): Promise<boolean> {
  if (!userId) return false;
  try {
    const { error } = await supabase.from("contacts").upsert({
      id: c.id,
      user_id: userId,
      data: c as unknown as NonNullable<Json>,
      phones: phoneKeys(c),
      updated_at: c.updatedAt,
    });
    if (!error) return true;
  } catch {
    // Fall through to the common recovery path.
  }
  {
    toast.error("No se pudo guardar. Revisa tu conexión o tu plan.");
    if (state.account?.userId === userId) void loadForUser(userId, true);
    return false;
  }
}

function replace(c: Contact) {
  const previous = state.contacts.find((x) => x.id === c.id);
  const userId = state.account?.userId;
  emit({ ...state, contacts: state.contacts.map((x) => (x.id === c.id ? c : x)) });
  void persist(c, userId).then((ok) => {
    if (
      !ok &&
      previous &&
      state.account?.userId === userId &&
      state.contacts.some((x) => x === c)
    ) {
      emit({ ...state, contacts: state.contacts.map((x) => (x.id === c.id ? previous : x)) });
    }
  });
}

export const actions = {
  async addContact(input: {
    countryCode: string;
    phone: string;
    note?: string;
    clientType: NonNullable<Contact["clientType"]>;
    linkedOwnerIds?: string[];
    linkedPropertyIds?: string[];
  }): Promise<string | null> {
    if (!guard()) return null;
    if (
      !canSaveQuickCapture({
        clientType: input.clientType,
        phone: input.phone,
        note: input.note ?? "",
        linkedPropertyIds: input.linkedPropertyIds ?? [],
      })
    ) {
      toast.error(
        input.clientType === 4
          ? "Relaciona un inmueble o escribe una nota para este interesado."
          : "Revisa el tipo de cliente y el número de teléfono.",
      );
      return null;
    }
    const c: Contact = {
      id: uid(),
      createdAt: now(),
      updatedAt: now(),
      countryCode: input.countryCode,
      phone: input.phone,
      note: input.note || undefined,
      status: "por_contactar",
      clientType: input.clientType,
      clientTypeVersion: 2,
      linkedOwnerIds: input.linkedOwnerIds ?? [],
      linkedPropertyIds: input.linkedPropertyIds ?? [],
      logs: [],
    };
    emit({ ...state, contacts: [c, ...state.contacts] });
    const userId = state.account?.userId;
    const ok = await persist(c, userId);
    if (!ok) {
      if (state.account?.userId === userId)
        emit({ ...state, contacts: state.contacts.filter((x) => x.id !== c.id) });
      return null;
    }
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
  updateLog(id: string, logId: string, patch: Partial<LogEntry>): boolean {
    if (!guard()) return false;
    const c = state.contacts.find((x) => x.id === id);
    if (!c || !c.logs.some((log) => log.id === logId)) return false;
    replace({
      ...c,
      logs: c.logs.map((log) => (log.id === logId ? { ...log, ...patch } : log)),
      updatedAt: now(),
    });
    return true;
  },
  async deleteContact(id: string) {
    const userId = state.account?.userId;
    if (!userId) return false;
    const affected = state.contacts.filter((c) => c.linkedOwnerIds.includes(id));
    const deletedOwner = state.contacts.find((owner) => owner.id === id);
    const removedPropertyIds = new Set(
      deletedOwner ? contactProperties(deletedOwner).map((p) => p.id) : [],
    );
    emit({
      ...state,
      contacts: state.contacts
        .filter((c) => c.id !== id)
        .map((c) => {
          if (!c.linkedOwnerIds.includes(id)) return c;
          return {
            ...c,
            linkedOwnerIds: c.linkedOwnerIds.filter((x) => x !== id),
            linkedPropertyIds: (c.linkedPropertyIds ?? []).filter(
              (x) => !removedPropertyIds.has(x),
            ),
          };
        }),
    });
    let error: unknown;
    try {
      ({ error } = await supabase.from("contacts").delete().eq("id", id));
    } catch {
      error = new Error("network");
    }
    if (error) {
      toast.error("No se pudo eliminar el contacto. Se restaurarán los datos.");
      if (state.account?.userId === userId) await loadForUser(userId, true);
      return false;
    }
    if (canWrite()) {
      for (const c of affected) {
        const updated = state.contacts.find((x) => x.id === c.id);
        if (updated) await persist(updated, userId);
      }
    }
    return true;
  },
  async updateSettings(patch: Partial<Settings>) {
    const settings = { ...state.settings, ...patch };
    emit({ ...state, settings });
    if (state.account) {
      const userId = state.account.userId;
      let error: unknown;
      try {
        ({ error } = await supabase
          .from("profiles")
          .update({ settings: settings as unknown as Json })
          .eq("id", userId));
      } catch {
        error = new Error("network");
      }
      if (error) {
        toast.error("No se pudieron guardar los ajustes.");
        if (state.account?.userId === userId) await loadForUser(userId, true);
        return false;
      }
    }
    return true;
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
      linkedPropertyIds: (c.linkedPropertyIds ?? []).map((x) =>
        x.replace(/^demo-owner-\d/, (m) => map.get(m) ?? m),
      ),
      properties: c.properties?.map((p) => ({
        ...p,
        id: p.id.replace(/^demo-owner-\d/, (m) => map.get(m) ?? m),
      })),
    }));
    emit({ ...state, contacts: [...fixed, ...state.contacts] });
    fixed.forEach((c) => void persist(c));
  },
  async clearDemo() {
    const ids = state.contacts.filter((c) => c.isDemo).map((c) => c.id);
    const userId = state.account?.userId;
    emit({ ...state, contacts: state.contacts.filter((c) => !c.isDemo) });
    if (ids.length && userId) {
      let error: unknown;
      try {
        ({ error } = await supabase.from("contacts").delete().in("id", ids));
      } catch {
        error = new Error("network");
      }
      if (error) {
        toast.error("No se pudieron borrar los datos de demostración.");
        if (state.account?.userId === userId) await loadForUser(userId, true);
      }
    }
  },
  async refreshAccount() {
    if (state.account) await loadForUser(state.account.userId, true);
  },
};

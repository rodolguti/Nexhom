import { useSyncExternalStore } from "react";
import type { AppState, Contact, LogEntry, Settings } from "./types";
import { buildDemoContacts } from "./demo";

const KEY = "nexhom:v1";

export const DEFAULT_SETTINGS: Settings = {
  remindersOn: true,
  offsets: [60, 15],
  defaultCountry: "57",
  waTemplatePorContactar:
    "Hola, soy tu asesor inmobiliario de NEXHOM. ¿Tienes un minuto para hablar sobre tu inmueble?",
  waTemplateActivo: "Hola {nombre}, te escribo para darle seguimiento a nuestra gestión.",
};

const EMPTY: AppState = { contacts: [], settings: DEFAULT_SETTINGS };

let state: AppState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      state = {
        contacts: parsed.contacts ?? [],
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      };
    }
  } catch {
    state = EMPTY;
  }
}

function set(next: AppState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => EMPTY,
  );
}

export function uid(): string {
  return crypto.randomUUID();
}

const now = () => new Date().toISOString();

export const actions = {
  addContact(input: { countryCode: string; phone: string; note?: string }): string {
    const id = uid();
    const c: Contact = {
      id,
      createdAt: now(),
      updatedAt: now(),
      countryCode: input.countryCode,
      phone: input.phone,
      note: input.note || undefined,
      status: "por_contactar",
      linkedOwnerIds: [],
      logs: [],
    };
    set({ ...state, contacts: [c, ...state.contacts] });
    return id;
  },
  updateContact(id: string, patch: Partial<Contact>) {
    set({
      ...state,
      contacts: state.contacts.map((c) =>
        c.id === id ? { ...c, ...patch, updatedAt: now() } : c,
      ),
    });
  },
  addLog(id: string, entry: Omit<LogEntry, "id" | "createdAt">) {
    const log: LogEntry = { ...entry, id: uid(), createdAt: now() };
    set({
      ...state,
      contacts: state.contacts.map((c) =>
        c.id === id ? { ...c, logs: [log, ...c.logs], updatedAt: now() } : c,
      ),
    });
  },
  deleteContact(id: string) {
    set({
      ...state,
      contacts: state.contacts
        .filter((c) => c.id !== id)
        .map((c) => ({ ...c, linkedOwnerIds: c.linkedOwnerIds.filter((x) => x !== id) })),
    });
  },
  updateSettings(patch: Partial<Settings>) {
    set({ ...state, settings: { ...state.settings, ...patch } });
  },
  loadDemo() {
    const demo = buildDemoContacts();
    set({ ...state, contacts: [...demo, ...state.contacts.filter((c) => !c.isDemo)] });
  },
  clearDemo() {
    const demoIds = new Set(state.contacts.filter((c) => c.isDemo).map((c) => c.id));
    set({
      ...state,
      contacts: state.contacts
        .filter((c) => !c.isDemo)
        .map((c) => ({ ...c, linkedOwnerIds: c.linkedOwnerIds.filter((x) => !demoIds.has(x)) })),
    });
  },
};

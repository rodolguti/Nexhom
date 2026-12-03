import { useState, useSyncExternalStore } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { actions, useAppState } from "@/lib/nexhom/store";
import { COUNTRY_CODES } from "@/lib/nexhom/types";
import { cleanDigits, findDuplicate, displayPhone } from "@/lib/nexhom/rules";
import { VoiceButton, appendText } from "./VoiceButton";

let open = false;
const subs = new Set<() => void>();
export function openQuickCapture() {
  open = true;
  subs.forEach((s) => s());
}
function setOpen(v: boolean) {
  open = v;
  subs.forEach((s) => s());
}
function useOpen() {
  return useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => open,
    () => false,
  );
}

export function QuickCapture() {
  const isOpen = useOpen();
  const { settings, contacts } = useAppState();
  const [cc, setCc] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const navigate = useNavigate();
  const country = cc ?? settings.defaultCountry;
  const dup = findDuplicate(contacts, country, phone);

  const save = (goTo: boolean) => {
    const digits = cleanDigits(phone);
    if (digits.length < 7) {
      toast.error("Escribe un número válido");
      return;
    }
    if (dup) {
      toast.error("Ese número ya existe. Usa “Cargar datos existentes”.");
      return;
    }
    const id = actions.addContact({ countryCode: country, phone: digits, note: note.trim() });
    if (!id) return;
    toast.success("Contacto guardado en Por contactar");
    setPhone("");
    setNote("");
    setOpen(false);
    if (goTo) navigate({ to: "/contacto/$id", params: { id } });
  };

  return (
    <Drawer open={isOpen} onOpenChange={setOpen}>
      <DrawerContent>
        <div className="mx-auto w-full max-w-md px-5 pb-8">
          <DrawerHeader className="px-0 text-left">
            <DrawerTitle className="font-display text-2xl">Captura rápida</DrawerTitle>
            <DrawerDescription>Solo el número. Lo completas después.</DrawerDescription>
          </DrawerHeader>
          <label className="text-xs font-semibold text-muted-foreground" htmlFor="qc-phone">Teléfono</label>
          <div className="mt-1 flex gap-2">
            <select
              aria-label="Indicativo"
              value={country}
              onChange={(e) => setCc(e.target.value)}
              className="h-14 rounded-xl border bg-card px-2 text-base"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>{c.label}</option>
              ))}
            </select>
            <input
              id="qc-phone"
              inputMode="tel"
              autoFocus
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="300 123 4567"
              className="h-14 min-w-0 flex-1 rounded-xl border bg-card px-4 font-mono text-xl tracking-wide outline-hidden focus:ring-2 focus:ring-ring"
            />
          </div>
          {dup && (
            <div role="alert" className="mt-3 rounded-xl border border-warning bg-warning/12 p-3 text-sm">
              <p className="font-semibold text-warning-ink">Este número ya existe</p>
              <p>Pertenece a <b>{dup.name || displayPhone(dup.countryCode, dup.phone)}</b>.</p>
              <button type="button" onClick={() => { setPhone(""); setNote(""); setOpen(false); navigate({ to: "/contacto/$id", params: { id: dup.id } }); }}
                className="mt-2 h-10 w-full rounded-lg bg-primary text-sm font-bold text-primary-foreground">Cargar datos existentes</button>
            </div>
          )}
          <div className="mt-4 flex items-center justify-between">
            <label className="text-xs font-semibold text-muted-foreground" htmlFor="qc-note">Nota rápida (opcional)</label>
            <VoiceButton
              onText={(t) => {
                const digits = cleanDigits(t);
                if (!phone && digits.length >= 7) setPhone(digits);
                else setNote((n) => appendText(n, t));
              }}
            />
          </div>
          <textarea
            id="qc-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Ej. Vio el aviso del apto en Laureles"
            className="mt-1 w-full rounded-xl border bg-card p-3 text-base outline-hidden focus:ring-2 focus:ring-ring"
          />
          <button
            type="button"
            onClick={() => save(false)}
            className="mt-5 h-14 w-full rounded-2xl bg-primary text-base font-bold text-primary-foreground"
          >
            Guardar contacto
          </button>
          <button type="button" onClick={() => save(true)} className="mt-2 h-11 w-full text-sm font-semibold text-primary">
            Guardar y abrir ficha
          </button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

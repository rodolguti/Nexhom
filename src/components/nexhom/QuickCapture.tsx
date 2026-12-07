import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from "@/components/ui/drawer";
import { actions, useAppState } from "@/lib/nexhom/store";
import {
  CLIENT_TYPES,
  CLIENT_TYPE_LABELS,
  COUNTRY_CODES,
  OWNER_CLIENT_TYPES,
  type ClientType,
} from "@/lib/nexhom/types";
import {
  canSaveQuickCapture,
  cleanDigits,
  contactProperties,
  findDuplicate,
  displayPhone,
} from "@/lib/nexhom/rules";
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
  const [clientType, setClientType] = useState<ClientType | "">("");
  const [ownerType, setOwnerType] = useState<ClientType | "todos">("todos");
  const [neighborhood, setNeighborhood] = useState("");
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const navigate = useNavigate();
  const country = cc ?? settings.defaultCountry;
  const dup = findDuplicate(contacts, country, phone);
  const allListings = useMemo(
    () =>
      contacts
        .filter(
          (c) => c.status === "activo" && OWNER_CLIENT_TYPES.includes(c.clientType as ClientType),
        )
        .flatMap((owner) => contactProperties(owner).map((property) => ({ owner, property }))),
    [contacts],
  );
  const listings = useMemo(
    () =>
      allListings
        .filter(({ owner }) => ownerType === "todos" || owner.clientType === ownerType)
        .filter(
          ({ property }) =>
            !neighborhood.trim() ||
            (property.neighborhood ?? "")
              .toLocaleLowerCase()
              .includes(neighborhood.trim().toLocaleLowerCase()),
        ),
    [allListings, ownerType, neighborhood],
  );
  const selectedListings = Object.values(selected)
    .map((key) => allListings.find((x) => `${x.owner.id}:${x.property.id}` === key))
    .filter((x): x is (typeof allListings)[number] => !!x);
  const stepCount = clientType === 4 ? 3 : 2;
  const onTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.25)
      setStep((current) => Math.max(0, Math.min(stepCount - 1, current + (dx < 0 ? 1 : -1))));
  };

  const save = async (goTo: boolean) => {
    const digits = cleanDigits(phone);
    const linkedPropertyIds = selectedListings.map(({ property }) => property.id);
    if (!clientType) {
      toast.error("Selecciona el tipo de cliente");
      return;
    }
    if (digits.length !== 10) {
      toast.error("El teléfono debe tener 10 dígitos");
      return;
    }
    if (dup) {
      toast.error("Ese número ya existe. Usa “Cargar datos existentes”.");
      return;
    }
    if (!canSaveQuickCapture({ clientType, phone: digits, note, linkedPropertyIds })) {
      toast.error(
        "Para un interesado en inmueble publicado, relaciona un inmueble o escribe una nota.",
      );
      return;
    }
    setSaving(true);
    const id = await actions.addContact({
      countryCode: country,
      phone: digits,
      ...(note.trim() ? { note: note.trim() } : {}),
      clientType,
      linkedOwnerIds: [...new Set(selectedListings.map(({ owner }) => owner.id))],
      linkedPropertyIds,
    });
    setSaving(false);
    if (!id) return;
    toast.success("Contacto guardado");
    setPhone("");
    setNote("");
    setClientType("");
    setSelected({});
    setNeighborhood("");
    setOwnerType("todos");
    setOpen(false);
    if (goTo) navigate({ to: "/contacto/$id", params: { id } });
  };

  return (
    <Drawer open={isOpen} onOpenChange={setOpen}>
      <DrawerContent>
        <div
          className="mx-auto max-h-[85vh] w-full max-w-md overflow-y-auto px-5 pb-8"
          onTouchStart={(event) => {
            const touch = event.touches[0];
            if (touch) swipeStart.current = { x: touch.clientX, y: touch.clientY };
          }}
          onTouchEnd={onTouchEnd}
        >
          <DrawerHeader className="px-0 text-left">
            <DrawerTitle className="font-display text-2xl">Captura rápida</DrawerTitle>
            <DrawerDescription>
              Elige el tipo, registra el teléfono y agrega una nota si lo necesitas.
            </DrawerDescription>
          </DrawerHeader>

          {step === 0 && (
            <>
              <h3 className="section-heading mb-3">Información del cliente</h3>
              <label htmlFor="qc-type" className="text-xs font-semibold text-muted-foreground">
                Tipo de cliente <span aria-hidden="true">*</span>
              </label>
              <select
                id="qc-type"
                required
                value={clientType}
                onChange={(e) => {
                  const type = e.target.value ? (Number(e.target.value) as ClientType) : "";
                  setClientType(type);
                  if (type !== 4) setSelected({});
                  setStep(0);
                }}
                className="mt-1 h-12 w-full rounded-xl border bg-card px-3"
              >
                <option value="">Selecciona el tipo de cliente</option>
                {CLIENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {CLIENT_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </>
          )}

          {clientType === 4 && step === 1 && (
            <section
              className="mt-4 space-y-3 rounded-2xl border p-3"
              aria-label="Inmuebles de interés"
            >
              <div>
                <h3 className="section-heading">Inmuebles de interés</h3>
                <p className="mt-2 font-semibold">¿En qué inmueble está interesado?</p>
                <p className="text-xs text-muted-foreground">
                  Busca y selecciona uno o varios inmuebles publicados.
                </p>
              </div>
              <label className="block text-xs font-semibold">
                Tipo de cliente propietario
                <select
                  aria-label="Filtrar por tipo de cliente propietario"
                  value={ownerType}
                  onChange={(e) =>
                    setOwnerType(
                      e.target.value === "todos" ? "todos" : (Number(e.target.value) as ClientType),
                    )
                  }
                  className="mt-1 h-11 w-full rounded-xl border bg-card px-3"
                >
                  <option value="todos">Todos los tipos</option>
                  {OWNER_CLIENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {CLIENT_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold">
                Barrio
                <input
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Buscar por barrio"
                  className="mt-1 h-11 w-full rounded-xl border bg-card px-3 text-sm"
                />
              </label>
              <div
                className="max-h-52 space-y-2 overflow-y-auto"
                role="group"
                aria-label="Resultados de inmuebles"
              >
                {listings.map(({ owner, property }) => {
                  const key = `${owner.id}:${property.id}`;
                  return (
                    <label
                      key={key}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={selected[key] === key}
                        onChange={(e) =>
                          setSelected((current) => {
                            const next = { ...current };
                            if (e.target.checked) next[key] = key;
                            else delete next[key];
                            return next;
                          })
                        }
                        className="mt-1 size-4 accent-primary"
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold">
                          {property.neighborhood || "Sin barrio"}
                          {property.address ? ` · ${property.address}` : ""}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {owner.name || displayPhone(owner.countryCode, owner.phone)} ·{" "}
                          {CLIENT_TYPE_LABELS[owner.clientType as ClientType]}
                        </span>
                      </span>
                    </label>
                  );
                })}
                {listings.length === 0 && (
                  <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                    No hay inmuebles que coincidan. Describe el inmueble en la nota para continuar.
                  </p>
                )}
              </div>
              {selectedListings.length > 0 && (
                <p className="text-xs font-medium text-primary">
                  {selectedListings.length} inmueble(s) seleccionado(s)
                </p>
              )}
            </section>
          )}

          {step === stepCount - 1 && (
            <>
              <h3 className="section-heading mb-3">Información del contacto</h3>
              <label
                className="mt-4 block text-xs font-semibold text-muted-foreground"
                htmlFor="qc-phone"
              >
                Teléfono <span aria-hidden="true">*</span>
              </label>
              <div className="mt-1 flex gap-2">
                <select
                  aria-label="Indicativo"
                  value={country}
                  onChange={(e) => setCc(e.target.value)}
                  className="h-14 rounded-xl border bg-card px-2 text-base"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  id="qc-phone"
                  inputMode="numeric"
                  autoFocus
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(cleanDigits(e.target.value).slice(0, 10))}
                  placeholder="300 123 4567"
                  className="h-14 min-w-0 flex-1 rounded-xl border bg-card px-4 font-mono text-xl tracking-wide outline-hidden focus:ring-2 focus:ring-ring"
                />
              </div>
              {dup && (
                <div
                  role="alert"
                  className="mt-3 rounded-xl border border-warning bg-warning/12 p-3 text-sm"
                >
                  <p className="font-semibold text-warning-ink">Este número ya existe</p>
                  <p>
                    Pertenece a <b>{dup.name || displayPhone(dup.countryCode, dup.phone)}</b>.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPhone("");
                      setNote("");
                      setOpen(false);
                      navigate({ to: "/contacto/$id", params: { id: dup.id } });
                    }}
                    className="mt-2 h-10 w-full rounded-lg bg-primary text-sm font-bold text-primary-foreground"
                  >
                    Cargar datos existentes
                  </button>
                </div>
              )}

              <div className="mt-4 flex items-center justify-between">
                <label className="text-xs font-semibold text-muted-foreground" htmlFor="qc-note">
                  Nota{" "}
                  {clientType === 4 && selectedListings.length === 0
                    ? "(obligatoria si no relacionas un inmueble)"
                    : "(opcional)"}
                </label>
                <VoiceButton
                  onText={(t) => {
                    const digits = cleanDigits(t);
                    if (!phone && digits.length === 10) setPhone(digits);
                    else setNote((n) => appendText(n, t));
                  }}
                />
              </div>
              <textarea
                id="qc-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder={
                  clientType === 4
                    ? "Describe el inmueble de interés si no aparece en la búsqueda"
                    : "Agrega una nota (opcional)"
                }
                className="mt-1 w-full rounded-xl border bg-card p-3 text-base outline-hidden focus:ring-2 focus:ring-ring"
              />

              <button
                type="button"
                onClick={() => void save(false)}
                disabled={saving}
                className="mt-5 h-14 w-full rounded-2xl bg-primary text-base font-bold text-primary-foreground disabled:opacity-50"
              >
                {saving ? "Guardando…" : "Guardar contacto"}
              </button>
              <button
                type="button"
                onClick={() => void save(true)}
                disabled={saving}
                className="mt-2 h-11 w-full text-sm font-semibold text-primary disabled:opacity-50"
              >
                Guardar y abrir ficha
              </button>
            </>
          )}
          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((current) => Math.max(0, current - 1))}
              className="inline-flex h-10 items-center gap-1 rounded-lg border px-3 text-sm font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="size-4" />
              Anterior
            </button>
            <span className="text-xs font-semibold text-muted-foreground">
              {step + 1} de {stepCount}
            </span>
            <button
              type="button"
              disabled={step >= stepCount - 1 || !clientType}
              onClick={() => setStep((current) => Math.min(stepCount - 1, current + 1))}
              className="inline-flex h-10 items-center gap-1 rounded-lg border px-3 text-sm font-semibold disabled:opacity-40"
            >
              Siguiente
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

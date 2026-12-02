import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, MapPin, RotateCcw, Trash2, UserCheck, UserX, Check } from "lucide-react";
import { actions, useAppState } from "@/lib/nexhom/store";
import {
  CLIENT_TYPE_LABELS, COUNTRY_CODES, DISCARD_REASONS, LOG_TAGS, OPERATION_LABELS,
  type ClientType, type Contact, type Operation, type Property,
} from "@/lib/nexhom/types";
import { cleanDigits, displayPhone, needsRentValue, needsSaleValue, nextAction, normalizeProperty, validateOwnerProperty } from "@/lib/nexhom/rules";
import { PhoneActions, PhoneLink } from "@/components/nexhom/PhoneActions";
import { OwnerMiniCard, StatusBadge, TypeBadge } from "@/components/nexhom/ContactCard";
import { Field, NumberField, Stepper, TextField, inputCls } from "@/components/nexhom/fields";
import { VoiceButton, appendText } from "@/components/nexhom/VoiceButton";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

export const Route = createFileRoute("/_authenticated/contacto/$id")({
  head: () => ({
    meta: [
      { title: "Ficha de contacto · NEXHOM" },
      { name: "description", content: "Datos, historial y próxima gestión del contacto." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Ficha de contacto · NEXHOM" },
      { property: "og:description", content: "Datos, historial y próxima gestión del contacto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const { id } = Route.useParams();
  const { contacts } = useAppState();
  const c = contacts.find((x) => x.id === id);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  if (!c) {
    return (
      <div className="px-5 py-20 text-center">
        <p className="text-muted-foreground">{hydrated ? "Este contacto no existe." : "Cargando…"}</p>
        <Link to="/directorio" className="mt-4 inline-block font-semibold text-primary">Ir al directorio</Link>
      </div>
    );
  }
  return <ContactDetail key={c.id} c={c} all={contacts} />;
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-card">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function ContactDetail({ c, all }: { c: Contact; all: Contact[] }) {
  const navigate = useNavigate();
  const [typePicker, setTypePicker] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const owners = all.filter((x) => x.clientType === 1 && x.status === "activo" && x.id !== c.id);
  const linkedOwners = all.filter((x) => c.linkedOwnerIds.includes(x.id));
  const interested = all.filter((x) => x.linkedOwnerIds.includes(c.id));

  const constitute = (t: ClientType) => {
    actions.updateContact(c.id, {
      status: "activo", clientType: t, discardReason: undefined,
      ...(t === 1 && !c.property ? { property: { operation: "venta" as Operation } } : {}),
    });
    setTypePicker(false);
    toast.success(`Cliente activo · ${CLIENT_TYPE_LABELS[t]}`);
  };

  return (
    <div className="pb-6">
      <header className="bg-primary px-4 pb-5 pt-4 text-primary-foreground">
        <button type="button" onClick={() => window.history.length > 1 ? window.history.back() : navigate({ to: "/directorio" })}
          className="-ml-1 mb-3 inline-flex items-center gap-1 text-sm opacity-80"><ArrowLeft className="size-4" />Volver</button>
        <h1 className="font-display text-2xl font-bold">{c.name || displayPhone(c.countryCode, c.phone)}</h1>
        <div className="mt-2 flex flex-wrap gap-1.5 [&>span]:bg-primary-foreground/90">
          <StatusBadge c={c} /><TypeBadge c={c} />
        </div>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className="truncate font-mono text-sm opacity-90">{displayPhone(c.countryCode, c.phone)}</p>
          <PhoneActions contact={c} />
        </div>
      </header>

      <div className="space-y-4 px-4 pt-4">
        {/* Status */}
        <Block title="Estado">
          {c.status === "descartado" ? (
            <div className="space-y-3">
              <p className="text-sm">Descartado{c.discardReason ? ` · ${c.discardReason}` : ""}. El historial se conserva.</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { actions.updateContact(c.id, { status: "por_contactar", discardReason: undefined }); toast("Reactivado en Por contactar"); }}
                  className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold"><RotateCcw className="size-4" />Por contactar</button>
                <button type="button" onClick={() => c.clientType ? constitute(c.clientType) : setTypePicker(true)}
                  className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl bg-success text-sm font-semibold text-success-foreground"><UserCheck className="size-4" />Cliente activo</button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setTypePicker(true)}
                className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl bg-success text-sm font-semibold text-success-foreground">
                <UserCheck className="size-4" />{c.status === "activo" ? "Cambiar tipo" : "Constituir cliente"}
              </button>
              <button type="button" onClick={() => setDiscardOpen(true)}
                className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold"><UserX className="size-4" />Descartar</button>
              {c.status === "activo" && (
                <button type="button" onClick={() => actions.updateContact(c.id, { status: "por_contactar" })}
                  className="col-span-2 h-10 text-sm font-semibold text-muted-foreground">Volver a Por contactar</button>
              )}
            </div>
          )}
        </Block>

        {c.status === "por_contactar" && <BasicForm c={c} />}
        {c.status !== "por_contactar" && c.clientType === 1 && <OwnerForm c={c} />}
        {c.status !== "por_contactar" && (c.clientType === 2 || c.clientType === 3) && <BasicForm c={c} />}

        {(c.clientType === 2 || c.clientType === 3) && c.status !== "por_contactar" && (
          <Block title={c.clientType === 2 ? "Inmuebles de interés (propietarios)" : "Inmuebles que pueden encajar"}>
            <div className="space-y-2">
              {linkedOwners.map((o) => <OwnerMiniCard key={o.id} c={o} />)}
              {linkedOwners.length === 0 && <p className="text-sm text-muted-foreground">Sin inmuebles vinculados.</p>}
            </div>
            <OwnerPicker c={c} owners={owners} />
          </Block>
        )}

        {c.clientType === 1 && interested.length > 0 && (
          <Block title={`Interesados en este inmueble (${interested.length})`}>
            <div className="space-y-2">
              {interested.map((x) => (
                <Link key={x.id} to="/contacto/$id" params={{ id: x.id }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{x.name || displayPhone(x.countryCode, x.phone)}</p>
                    <p className="text-xs text-muted-foreground">{x.clientType ? CLIENT_TYPE_LABELS[x.clientType] : ""}</p>
                  </div>
                  <PhoneActions contact={x} compact />
                </Link>
              ))}
            </div>
          </Block>
        )}

        <LogModule c={c} />

        <button type="button" onClick={() => {
          if (window.confirm("¿Eliminar este contacto y todo su historial? No se puede deshacer.")) {
            actions.deleteContact(c.id); navigate({ to: "/directorio" });
          }
        }} className="mx-auto flex items-center gap-1.5 py-3 text-sm font-semibold text-destructive">
          <Trash2 className="size-4" />Eliminar contacto
        </button>
      </div>

      <Drawer open={typePicker} onOpenChange={setTypePicker}>
        <DrawerContent>
          <div className="mx-auto w-full max-w-md px-5 pb-8">
            <DrawerHeader className="px-0 text-left"><DrawerTitle className="font-display text-xl">¿Qué tipo de cliente es?</DrawerTitle></DrawerHeader>
            <div className="space-y-2">
              {([1, 2, 3] as ClientType[]).map((t) => (
                <button key={t} type="button" onClick={() => constitute(t)}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left ${c.clientType === t && c.status === "activo" ? "border-primary" : ""}`}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary font-display font-bold text-primary-foreground">{t}</span>
                  <span className="font-semibold">{CLIENT_TYPE_LABELS[t]}</span>
                </button>
              ))}
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={discardOpen} onOpenChange={setDiscardOpen}>
        <DrawerContent>
          <div className="mx-auto w-full max-w-md px-5 pb-8">
            <DrawerHeader className="px-0 text-left"><DrawerTitle className="font-display text-xl">Motivo del descarte (opcional)</DrawerTitle></DrawerHeader>
            <div className="grid grid-cols-2 gap-2">
              {[...DISCARD_REASONS, "Sin motivo"].map((r) => (
                <button key={r} type="button" onClick={() => {
                  actions.updateContact(c.id, { status: "descartado", discardReason: r === "Sin motivo" ? undefined : r });
                  setDiscardOpen(false); toast("Contacto descartado");
                }} className="h-14 rounded-xl border px-2 text-sm font-semibold">{r}</button>
              ))}
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function PhoneEditor({ cc, phone, setCc, setPhone }: { cc: string; phone: string; setCc: (v: string) => void; setPhone: (v: string) => void }) {
  return (
    <Field label="Teléfono" htmlFor="f-phone">
      <div className="flex gap-2">
        <select aria-label="Indicativo" value={cc} onChange={(e) => setCc(e.target.value)} className="h-12 rounded-xl border bg-card px-2">
          {COUNTRY_CODES.map((x) => <option key={x.code} value={x.code}>{x.label}</option>)}
        </select>
        <input id="f-phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputCls} font-mono`} />
      </div>
    </Field>
  );
}

function SaveBar({ dirty, onSave }: { dirty: boolean; onSave: () => void }) {
  return (
    <button type="button" disabled={!dirty} onClick={onSave}
      className="mt-4 inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-xl bg-primary font-bold text-primary-foreground disabled:opacity-40">
      <Check className="size-4" />{dirty ? "Guardar cambios" : "Guardado"}
    </button>
  );
}

function BasicForm({ c }: { c: Contact }) {
  const [name, setName] = useState(c.name ?? "");
  const [cc, setCc] = useState(c.countryCode);
  const [phone, setPhone] = useState(c.phone);
  const [note, setNote] = useState(c.note ?? "");
  const dirty = name !== (c.name ?? "") || cc !== c.countryCode || phone !== c.phone || note !== (c.note ?? "");
  return (
    <Block title="Datos del contacto">
      <div className="space-y-3">
        <TextField id="f-name" label="Nombre" value={name} onChange={setName} />
        <PhoneEditor cc={cc} phone={phone} setCc={setCc} setPhone={setPhone} />
        <TextField id="f-note" label="Nota" value={note} onChange={setNote} multiline />
      </div>
      <SaveBar dirty={dirty} onSave={() => {
        if (cleanDigits(phone).length < 7) { toast.error("Número no válido"); return; }
        actions.updateContact(c.id, { name: name.trim() || undefined, countryCode: cc, phone: cleanDigits(phone), note: note.trim() || undefined });
        toast.success("Guardado");
      }} />
    </Block>
  );
}

function OwnerForm({ c }: { c: Contact }) {
  const [name, setName] = useState(c.name ?? "");
  const [cc, setCc] = useState(c.countryCode);
  const [phone, setPhone] = useState(c.phone);
  const [p, setP] = useState<Property>(c.property ?? { operation: "venta" });
  const [dirty, setDirty] = useState(false);
  const up = (patch: Partial<Property>) => { setP((x) => ({ ...x, ...patch })); setDirty(true); };
  const errors = validateOwnerProperty(p);
  const mapsQ = encodeURIComponent(`${p.address ?? ""} ${p.neighborhood ?? ""}`.trim());

  return (
    <Block title="Inmueble y propietario">
      <div className="space-y-3">
        <TextField id="f-name" label="Nombre del contacto" value={name} onChange={(v) => { setName(v); setDirty(true); }} />
        <PhoneEditor cc={cc} phone={phone} setCc={(v) => { setCc(v); setDirty(true); }} setPhone={(v) => { setPhone(v); setDirty(true); }} />
        <div>
          <p className="mb-1 text-sm font-semibold">Tipo de operación</p>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1" role="radiogroup">
            {(["venta", "arriendo", "ambos"] as Operation[]).map((o) => (
              <button key={o} type="button" role="radio" aria-checked={p.operation === o} onClick={() => up({ operation: o })}
                className={`h-10 rounded-lg text-sm font-semibold ${p.operation === o ? "bg-card shadow-card" : "text-muted-foreground"}`}>
                {o === "ambos" ? "Ambos" : OPERATION_LABELS[o]}
              </button>
            ))}
          </div>
        </div>
        {needsSaleValue(p) && <NumberField id="f-sale" label="Valor estimado del inmueble" money required value={p.saleValue} onChange={(v) => up({ saleValue: v })} />}
        {needsRentValue(p) && <NumberField id="f-rent" label="Valor del arriendo (mensual)" money required value={p.rentValue} onChange={(v) => up({ rentValue: v })} />}
        <TextField id="f-barrio" label="Barrio" value={p.neighborhood ?? ""} onChange={(v) => up({ neighborhood: v })} />
        <TextField id="f-dir" label="Dirección" value={p.address ?? ""} onChange={(v) => up({ address: v })} />
        {mapsQ && (
          <div className="grid grid-cols-2 gap-2">
            <a href={`https://www.google.com/maps/search/?api=1&query=${mapsQ}`} target="_blank" rel="noreferrer"
              className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border text-sm font-semibold"><MapPin className="size-4" />Google Maps</a>
            <a href={`https://waze.com/ul?q=${mapsQ}`} target="_blank" rel="noreferrer"
              className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border text-sm font-semibold"><MapPin className="size-4" />Waze</a>
          </div>
        )}
        <NumberField id="f-area" label="Área" suffix="m²" value={p.area} onChange={(v) => up({ area: v })} />
        <Stepper label="Habitaciones" value={p.rooms} onChange={(v) => up({ rooms: v })} />
        <Stepper label="Baños" step={0.5} value={p.baths} onChange={(v) => up({ baths: v })} />
        <Stepper label="Parqueaderos" value={p.parking} onChange={(v) => up({ parking: v })} />
        <NumberField id="f-admin" label="Valor de administración" money value={p.adminFee} onChange={(v) => up({ adminFee: v })} />
        <NumberField id="f-years" label="Años de construcción" suffix="años" value={p.yearsBuilt} onChange={(v) => up({ yearsBuilt: v })} />
        <TextField id="f-notes" label="Notas adicionales" multiline value={p.notes ?? ""} onChange={(v) => up({ notes: v })} />
      </div>
      {dirty && errors.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-xl bg-warning/12 p-3 text-sm text-warning-ink">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
      )}
      <SaveBar dirty={dirty} onSave={() => {
        if (errors.length) { toast.error(errors[0] ?? "Faltan datos"); return; }
        if (cleanDigits(phone).length < 7) { toast.error("Número no válido"); return; }
        actions.updateContact(c.id, { name: name.trim() || undefined, countryCode: cc, phone: cleanDigits(phone), property: normalizeProperty(p) });
        setDirty(false); toast.success("Ficha guardada");
      }} />
    </Block>
  );
}

function OwnerPicker({ c, owners }: { c: Contact; owners: Contact[] }) {
  const [open, setOpen] = useState(false);
  const toggle = (id: string) => {
    const set = new Set(c.linkedOwnerIds);
    if (set.has(id)) set.delete(id); else set.add(id);
    actions.updateContact(c.id, { linkedOwnerIds: [...set] });
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="mt-3 h-11 w-full rounded-xl border border-dashed text-sm font-semibold text-primary">
        Vincular / desvincular inmuebles
      </button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <div className="mx-auto max-h-[70vh] w-full max-w-md overflow-y-auto px-5 pb-8">
            <DrawerHeader className="px-0 text-left"><DrawerTitle className="font-display text-xl">Propietarios (Tipo 1)</DrawerTitle></DrawerHeader>
            {owners.length === 0 && <p className="text-sm text-muted-foreground">Aún no hay clientes Tipo 1 activos.</p>}
            <div className="space-y-2">
              {owners.map((o) => {
                const on = c.linkedOwnerIds.includes(o.id);
                return (
                  <button key={o.id} type="button" onClick={() => toggle(o.id)} aria-pressed={on}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left ${on ? "border-success bg-success/8" : ""}`}>
                    <span className={`grid size-6 shrink-0 place-items-center rounded-md border ${on ? "border-success bg-success text-success-foreground" : ""}`}>{on && <Check className="size-4" />}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{o.name || displayPhone(o.countryCode, o.phone)}</span>
                      <span className="block text-xs text-muted-foreground">{o.property?.neighborhood || "Sin barrio"} · {o.property ? OPERATION_LABELS[o.property.operation] : ""}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

function LogModule({ c }: { c: Contact }) {
  const [tags, setTags] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [nextAt, setNextAt] = useState("");
  const [nextDetail, setNextDetail] = useState("");
  const na = nextAction(c);

  const save = () => {
    if (!text.trim() && tags.length === 0 && !nextAt) { toast.error("Escribe la gestión o elige una etiqueta"); return; }
    actions.addLog(c.id, {
      tags, text: text.trim(),
      nextAt: nextAt ? new Date(nextAt).toISOString() : undefined,
      nextDetail: nextDetail.trim() || undefined,
    });
    setTags([]); setText(""); setNextAt(""); setNextDetail("");
    toast.success("Gestión registrada");
  };

  return (
    <Block title="Historial y próxima gestión">
      {na && (
        <div className="mb-4 rounded-xl border-l-4 border-warning bg-warning/10 p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-warning-ink">Próxima gestión</p>
          <p className="font-semibold capitalize">{new Date(na.at).toLocaleString("es-CO", { weekday: "long", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
          {na.detail && <p className="text-sm">{na.detail}</p>}
        </div>
      )}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {LOG_TAGS.map((t) => {
            const on = tags.includes(t);
            return (
              <button key={t} type="button" aria-pressed={on} onClick={() => setTags(on ? tags.filter((x) => x !== t) : [...tags, t])}
                className={`h-8 rounded-full border px-3 text-xs font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : ""}`}>{t}</button>
            );
          })}
        </div>
        <TextField id="log-text" label="Gestión realizada hoy" multiline value={text} onChange={setText} />
        <Field label="Fecha y hora de la próxima gestión" htmlFor="log-next">
          <input id="log-next" type="datetime-local" value={nextAt} onChange={(e) => setNextAt(e.target.value)} className={inputCls} />
        </Field>
        <div>
          <div className="mb-1 flex min-h-9 items-center justify-between gap-2">
            <label htmlFor="log-detail" className="text-sm font-semibold">Qué se hará en esa fecha</label>
            <VoiceButton onText={(t) => setNextDetail((v) => appendText(v, t))} />
          </div>
          <textarea id="log-detail" rows={2} value={nextDetail} onChange={(e) => setNextDetail(e.target.value)}
            className="w-full rounded-xl border bg-card p-3 text-base outline-hidden focus:ring-2 focus:ring-ring" />
        </div>
        <button type="button" onClick={save} className="h-12 w-full rounded-xl bg-success font-bold text-success-foreground">Registrar gestión</button>
      </div>

      {c.logs.length > 0 && (
        <ol className="mt-6 space-y-4 border-l-2 pl-4">
          {c.logs.map((l) => (
            <li key={l.id} className="relative">
              <span className="absolute -left-[23px] top-1 size-3 rounded-full border-2 border-card bg-primary" />
              <p className="text-xs font-semibold text-muted-foreground">
                {new Date(l.createdAt).toLocaleString("es-CO", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}
              </p>
              {l.tags.length > 0 && <p className="mt-0.5 text-xs font-semibold text-primary">{l.tags.join(" · ")}</p>}
              {l.text && <p className="text-sm">{l.text}</p>}
              {l.nextAt && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Pactado para {new Date(l.nextAt).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                  {l.nextDetail ? `: ${l.nextDetail}` : ""}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </Block>
  );
}

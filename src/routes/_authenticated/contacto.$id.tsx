import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Trash2,
  UserCheck,
  Check,
  Plus,
  MessageCircle,
  Phone,
  Pencil,
  X,
} from "lucide-react";
import { actions, canWrite, uid, useAppState } from "@/lib/nexhom/store";
import {
  CLIENT_TYPE_LABELS,
  CLIENT_TYPES,
  OWNER_CLIENT_TYPES,
  COUNTRY_CODES,
  DISCARD_REASONS,
  OPERATION_LABELS,
  type AltPhone,
  type ClientType,
  type Contact,
  type OwnedProperty,
} from "@/lib/nexhom/types";
import {
  allPhones,
  cleanDigits,
  contactProperties,
  displayPhone,
  findDuplicate,
  formatCOP,
  nextAction,
  normalizeProperty,
  telLink,
  waLink,
} from "@/lib/nexhom/rules";
import { PhoneActions, useWaText } from "@/components/nexhom/PhoneActions";
import { PropertyFormatTools } from "@/components/nexhom/PropertyFormatTools";
import {
  ContactAvatar,
  OwnerMiniCard,
  StatusBadge,
  TypeBadge,
} from "@/components/nexhom/ContactCard";
import { Field, NumberField, TextField, inputCls } from "@/components/nexhom/fields";
import { VoiceButton, appendText } from "@/components/nexhom/VoiceButton";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import municipalities from "@/lib/nexhom/data/colombia-municipalities.json";
import bogotaNeighborhoods from "@/lib/nexhom/data/bogota-neighborhoods.json";
import colombiaNeighborhoods from "@/lib/nexhom/data/colombia-neighborhoods.json";

const municipalityOptions = municipalities.map((x) => `${x.nom_mpio}, ${x.dpto}`);
const colombiaNeighborhoodCatalog = colombiaNeighborhoods as Record<string, string[]>;

export const Route = createFileRoute("/_authenticated/contacto/$id")({
  head: () => ({
    meta: [
      { title: "Ficha de contacto · NEXHAB" },
      {
        name: "description",
        content: "Datos, inmuebles, historial y próxima gestión del contacto.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Ficha de contacto · NEXHAB" },
      {
        property: "og:description",
        content: "Datos, inmuebles, historial y próxima gestión del contacto.",
      },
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
  if (c?.isRestricted || (c && !canWrite())) {
    return (
      <div className="mx-auto max-w-lg px-5 py-16 text-center">
        <h1 className="page-heading text-xl font-bold">Activa un plan para abrir este contacto</h1>
        <p className="mt-2 text-muted-foreground">
          El nombre sigue visible en el Directorio. La información completa se conserva de forma
          privada hasta que actives un plan.
        </p>
        <Link
          to="/ajustes"
          className="mt-5 inline-flex h-11 items-center rounded-xl bg-primary px-5 font-bold text-primary-foreground"
        >
          Ver planes
        </Link>
        <Link
          to="/directorio"
          className="ml-3 inline-flex h-11 items-center font-semibold text-primary"
        >
          Volver
        </Link>
      </div>
    );
  }
  if (!c) {
    return (
      <div className="px-5 py-20 text-center">
        <p className="text-muted-foreground">Este contacto no existe.</p>
        <Link to="/directorio" className="mt-4 inline-block font-semibold text-primary">
          Ir al directorio
        </Link>
      </div>
    );
  }
  return <ContactDetail key={c.id} c={c} all={contacts} />;
}

function Block({
  title,
  children,
  action,
}: {
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-card p-4">
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && (
            <h2 className="section-heading text-xs font-bold uppercase tracking-wider">{title}</h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function CatalogPicker({
  label,
  value,
  options,
  onSelect,
}: {
  label: string;
  value: string;
  options: string[];
  onSelect: (value: string | undefined) => void;
}) {
  const [query, setQuery] = useState(value);
  const [selected, setSelected] = useState(!!value);
  const normalized = query
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
  const matches =
    normalized && !selected
      ? options
          .filter((option) =>
            option
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .toLocaleLowerCase()
              .includes(normalized),
          )
          .slice(0, 8)
      : [];
  return (
    <div className="relative">
      <label className="block text-sm font-semibold">
        {label}
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(false);
            onSelect(undefined);
          }}
          className={`${inputCls} mt-1`}
          placeholder="Escribe para buscar y selecciona una opción"
          autoComplete="off"
        />
      </label>
      {matches.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border bg-card p-1 shadow-lg">
          {matches.map((option) => (
            <li key={option}>
              <button
                type="button"
                onClick={() => {
                  setQuery(option);
                  setSelected(true);
                  onSelect(option);
                }}
                className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-secondary"
              >
                {option}
              </button>
            </li>
          ))}
        </ul>
      )}
      {normalized && !selected && matches.length === 0 && (
        <p className="mt-1 text-xs text-warning-ink">Selecciona una opción válida del catálogo.</p>
      )}
    </div>
  );
}

function ContactDetail({ c, all }: { c: Contact; all: Contact[] }) {
  const navigate = useNavigate();
  const [typePicker, setTypePicker] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const owners = all.filter(
    (x) =>
      OWNER_CLIENT_TYPES.includes(x.clientType as ClientType) &&
      x.status === "activo" &&
      x.id !== c.id,
  );
  const linkedOwners = all.filter((x) => c.linkedOwnerIds.includes(x.id));
  const interested = all.filter((x) => x.linkedOwnerIds.includes(c.id));
  const unlinkListing = (owner: Contact, propertyId: string) => {
    const propertyIds = (c.linkedPropertyIds ?? []).filter((id) => id !== propertyId);
    const stillHasOwnerListings = contactProperties(owner).some((p) => propertyIds.includes(p.id));
    const linkedOwnerIds = stillHasOwnerListings
      ? c.linkedOwnerIds
      : c.linkedOwnerIds.filter((id) => id !== owner.id);
    actions.updateContact(c.id, { linkedPropertyIds: propertyIds, linkedOwnerIds });
  };

  const constitute = (t: ClientType) => {
    const ok = actions.updateContact(c.id, {
      status: c.status === "por_contactar" ? "por_contactar" : "activo",
      clientType: t,
      clientTypeVersion: 2,
      needsClientTypeReview: false,
      discardReason: undefined,
      ...(OWNER_CLIENT_TYPES.includes(t) && contactProperties(c).length === 0
        ? { properties: [] }
        : {}),
    });
    setTypePicker(false);
    if (ok)
      toast.success(
        `${c.status === "por_contactar" ? "Tipo asignado" : "Cliente activo"} · ${CLIENT_TYPE_LABELS[t]}`,
      );
  };

  return (
    <div className="pb-6">
      <div className="border-b bg-surface px-4 pb-5 pt-3">
        <button
          type="button"
          onClick={() =>
            window.history.length > 1 ? window.history.back() : navigate({ to: "/directorio" })
          }
          className="-ml-1 mb-3 inline-flex h-11 items-center gap-2 text-base font-semibold text-muted-foreground"
        >
          <ArrowLeft className="size-4" />
          Volver
        </button>
        <section className="contact-profile-hero">
          <div className="flex items-center gap-3">
            <ContactAvatar name={c.name} />
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-xl font-bold">
                {c.name || displayPhone(c.countryCode, c.phone)}
              </h1>
              {c.name && (
                <p className="brand-panel-muted mt-1 whitespace-nowrap font-mono text-base">
                  {displayPhone(c.countryCode, c.phone)}
                </p>
              )}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusBadge c={c} inverse />
            <TypeBadge c={c} inverse />
          </div>
          <div className="contact-profile-divider mt-4 flex items-center justify-between gap-3 border-t pt-3">
            <span className="brand-panel-muted text-base font-semibold">Contacto</span>
            <PhoneActions contact={c} />
          </div>
        </section>
      </div>

      <div className="space-y-4 px-4 pt-4">
        {(c.needsClientTypeReview || !c.clientType) && (
          <div role="alert" className="rounded-2xl border border-warning bg-warning/10 p-4">
            <p className="font-semibold">Falta clasificar este contacto</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Elige uno de los cinco tipos para completar su ficha.
            </p>
            <button
              type="button"
              onClick={() => setTypePicker(true)}
              className="mt-3 h-10 w-full rounded-xl bg-primary text-sm font-bold text-primary-foreground"
            >
              Elegir tipo de cliente
            </button>
          </div>
        )}
        <Block>
          {c.status === "descartado" ? (
            <div className="space-y-3">
              <p className="text-sm">
                Descartado{c.discardReason ? ` · ${c.discardReason}` : ""}. El historial se
                conserva.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (
                      actions.updateContact(c.id, {
                        status: "por_contactar",
                        discardReason: undefined,
                      })
                    )
                      toast("Reactivado en Por contactar");
                  }}
                  className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold"
                >
                  <RotateCcw className="size-4" />
                  Por contactar
                </button>
                <button
                  type="button"
                  onClick={() => (c.clientType ? constitute(c.clientType) : setTypePicker(true))}
                  className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
                >
                  <UserCheck className="size-4" />
                  Cliente activo
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {c.status === "activo" && (
                <button
                  type="button"
                  onClick={() => setTypePicker(true)}
                  className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
                >
                  <UserCheck className="size-4" />
                  Cambiar tipo
                </button>
              )}
              {c.status === "activo" && (
                <button
                  type="button"
                  onClick={() => actions.updateContact(c.id, { status: "por_contactar" })}
                  className="col-span-2 h-10 text-sm font-semibold text-muted-foreground"
                >
                  Volver a Por contactar
                </button>
              )}
            </div>
          )}
        </Block>

        <LogModule c={c} />

        <ContactForm c={c} all={all} />

        {c.clientType && OWNER_CLIENT_TYPES.includes(c.clientType) && <PropertiesSection c={c} />}

        {(c.clientType === 4 || c.clientType === 5) && (
          <Block {...(c.clientType === 5 ? {} : { title: "Inmuebles de interés" })}>
            {c.clientType === 5 && (
              <PropertyPicker
                c={c}
                owners={owners}
                triggerLabel="Inmuebles que pueden encajar"
                heading
              />
            )}
            {c.clientType === 4 ? (
              <div className="space-y-2">
                {linkedOwners.map((o) => (
                  <OwnerMiniCard
                    key={o.id}
                    c={o}
                    propertyIds={(c.linkedPropertyIds ?? []).filter((pid) =>
                      contactProperties(o).some((p) => p.id === pid),
                    )}
                  />
                ))}
                {linkedOwners.length === 0 && (
                  <p className="text-sm text-muted-foreground">Sin inmuebles vinculados.</p>
                )}
                <PropertyPicker c={c} owners={owners} />
              </div>
            ) : (
              <div className="space-y-2">
                {linkedOwners.flatMap((owner) =>
                  contactProperties(owner)
                    .filter((property) => (c.linkedPropertyIds ?? []).includes(property.id))
                    .map((property) => (
                      <div
                        key={property.id}
                        className="flex items-center gap-3 rounded-xl border p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">
                            {property.neighborhood || "Sin barrio"}
                            {property.address ? ` · ${property.address}` : ""}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {owner.name || displayPhone(owner.countryCode, owner.phone)} ·{" "}
                            {OPERATION_LABELS[property.operation]}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => unlinkListing(owner, property.id)}
                          aria-label="Desvincular inmueble"
                          title="Desvincular inmueble"
                          className="grid size-9 shrink-0 place-items-center rounded-full border text-destructive"
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                    )),
                )}
                {(!c.linkedPropertyIds || c.linkedPropertyIds.length === 0) && (
                  <p className="text-sm text-muted-foreground">Sin inmuebles vinculados.</p>
                )}
              </div>
            )}
          </Block>
        )}

        {c.clientType && OWNER_CLIENT_TYPES.includes(c.clientType) && interested.length > 0 && (
          <Block title={`Interesados en sus inmuebles (${interested.length})`}>
            <div className="space-y-2">
              {interested.map((x) => {
                const which = contactProperties(c).filter((p) =>
                  (x.linkedPropertyIds ?? []).includes(p.id),
                );
                return (
                  <Link
                    key={x.id}
                    to="/contacto/$id"
                    params={{ id: x.id }}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {x.name || displayPhone(x.countryCode, x.phone)}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {x.clientType ? CLIENT_TYPE_LABELS[x.clientType] : ""}
                        {which.length > 0 &&
                          ` · ${which.map((p) => p.neighborhood || OPERATION_LABELS[p.operation]).join(", ")}`}
                      </p>
                    </div>
                    <PhoneActions contact={x} compact />
                  </Link>
                );
              })}
            </div>
          </Block>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setDiscardOpen(true)}
            className="h-12 rounded-xl border text-sm font-bold text-warning-ink"
          >
            Descartar cliente
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm("¿Eliminar este cliente y todo su historial? No se puede deshacer.")
              ) {
                void actions.deleteContact(c.id).then(async (ok) => {
                  if (ok) await navigate({ to: "/directorio" });
                });
              }
            }}
            className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border text-sm font-bold text-destructive"
          >
            <Trash2 className="size-4" />
            Eliminar cliente
          </button>
        </div>
      </div>

      <Drawer open={typePicker} onOpenChange={setTypePicker}>
        <DrawerContent>
          <div className="mx-auto w-full max-w-md px-5 pb-8">
            <DrawerHeader className="px-0 text-left">
              <DrawerTitle className="font-display text-xl">¿Qué tipo de cliente es?</DrawerTitle>
            </DrawerHeader>
            <div className="space-y-2">
              {CLIENT_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => constitute(t)}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left ${c.clientType === t && c.status === "activo" ? "border-warning" : ""}`}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary font-display font-bold text-primary-foreground">
                    {t}
                  </span>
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
            <DrawerHeader className="px-0 text-left">
              <DrawerTitle className="font-display text-xl">
                Motivo del descarte (opcional)
              </DrawerTitle>
            </DrawerHeader>
            <div className="grid grid-cols-2 gap-2">
              {[...DISCARD_REASONS, "Sin motivo"].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    if (
                      actions.updateContact(c.id, {
                        status: "descartado",
                        discardReason: r === "Sin motivo" ? undefined : r,
                      })
                    )
                      toast("Contacto descartado");
                    setDiscardOpen(false);
                  }}
                  className="h-14 rounded-xl border px-2 text-sm font-semibold"
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

type PhoneRow = { countryCode: string; phone: string };

function PhoneRowEditor({
  idx,
  row,
  onChange,
  onRemove,
  all,
  selfId,
  waText,
}: {
  idx: number;
  row: PhoneRow;
  onChange: (r: PhoneRow) => void;
  onRemove?: () => void;
  all: Contact[];
  selfId: string;
  waText: string;
}) {
  const dup = findDuplicate(all, row.countryCode, row.phone, selfId);
  const valid = cleanDigits(row.phone).length === 10;
  return (
    <div className="rounded-xl border p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold">
          {idx === 0 ? "Teléfono principal" : `Teléfono alterno ${idx + 1}`}
        </span>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Quitar teléfono"
            className="text-muted-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      <div className="flex gap-2">
        <select
          aria-label={`Indicativo ${idx + 1}`}
          value={row.countryCode}
          onChange={(e) => onChange({ ...row, countryCode: e.target.value })}
          className="h-12 rounded-xl border bg-card px-2"
        >
          {COUNTRY_CODES.map((x) => (
            <option key={x.code} value={x.code}>
              {x.label}
            </option>
          ))}
        </select>
        <input
          aria-label={`Número ${idx + 1}`}
          inputMode="numeric"
          maxLength={10}
          value={row.phone}
          onChange={(e) => onChange({ ...row, phone: cleanDigits(e.target.value).slice(0, 10) })}
          className={`${inputCls} font-mono`}
        />
      </div>
      <div className="mt-2 flex items-center justify-end gap-2">
        {valid && (
          <>
            <a
              href={telLink(row.countryCode, row.phone)}
              aria-label="Llamar"
              className="grid size-10 place-items-center rounded-full border"
            >
              <Phone className="size-4" />
            </a>
            <a
              href={waLink(row.countryCode, row.phone, waText)}
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp"
              className="grid size-10 place-items-center rounded-full bg-success text-success-foreground"
            >
              <MessageCircle className="size-4" />
            </a>
          </>
        )}
      </div>
      {dup && (
        <p role="alert" className="mt-2 rounded-lg bg-warning/12 p-2 text-xs text-warning-ink">
          Este número ya pertenece a{" "}
          <Link to="/contacto/$id" params={{ id: dup.id }} className="font-bold underline">
            {dup.name || displayPhone(dup.countryCode, dup.phone)}
          </Link>
          .
        </p>
      )}
    </div>
  );
}

function ContactForm({ c, all }: { c: Contact; all: Contact[] }) {
  const init = () => allPhones(c).map((p) => ({ countryCode: p.countryCode, phone: p.phone }));
  const [name, setName] = useState(c.name ?? "");
  const [note, setNote] = useState(c.note ?? "");
  const [phones, setPhones] = useState<PhoneRow[]>(init);
  const [dirty, setDirty] = useState(false);
  const [step, setStep] = useState(0);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const finishSwipe = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.25) setStep(dx < 0 ? 1 : 0);
  };
  const waText = useWaText(c);
  useEffect(() => {
    setDirty(false);
  }, [c.id]);

  const save = () => {
    const rows = phones.filter((p, i) => i === 0 || cleanDigits(p.phone));
    const first = rows[0];
    if (!first || cleanDigits(first.phone).length !== 10) {
      toast.error("El teléfono principal debe tener 10 dígitos");
      return;
    }
    if (rows.slice(1).some((r) => cleanDigits(r.phone).length !== 10)) {
      toast.error("Cada teléfono alterno debe tener 10 dígitos");
      return;
    }
    for (const r of rows)
      if (findDuplicate(all, r.countryCode, r.phone, c.id)) {
        toast.error("Uno de los números ya pertenece a otro cliente");
        return;
      }
    const alt: AltPhone[] = rows
      .slice(1)
      .map((r) => ({ countryCode: r.countryCode, phone: cleanDigits(r.phone) }));
    if (
      actions.updateContact(c.id, {
        name: name.trim() || undefined,
        note: note.trim() || undefined,
        countryCode: first.countryCode,
        phone: cleanDigits(first.phone),
        phoneLabel: undefined,
        altPhones: alt,
      })
    ) {
      setDirty(false);
      toast.success("Guardado");
    }
  };

  return (
    <Block title="Información personal">
      <div
        className="min-h-[20rem] space-y-3"
        onTouchStart={(event) => {
          const touch = event.touches[0];
          if (touch) swipeStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={finishSwipe}
      >
        <h3 className="section-heading">Información personal</h3>
        {step === 0 && (
          <>
            <TextField
              id="f-name"
              label="Nombre del cliente"
              value={name}
              onChange={(v) => {
                setName(v);
                setDirty(true);
              }}
            />
            {phones.slice(0, 1).map((row, i) => (
              <PhoneRowEditor
                key={i}
                idx={i}
                row={row}
                all={all}
                selfId={c.id}
                waText={waText}
                onChange={(r) => {
                  setPhones(phones.map((x, j) => (j === i ? r : x)));
                  setDirty(true);
                }}
                {...(i > 0
                  ? {
                      onRemove: () => {
                        setPhones(phones.filter((_, j) => j !== i));
                        setDirty(true);
                      },
                    }
                  : {})}
              />
            ))}
            {phones.length < 3 && (
              <button
                type="button"
                onClick={() => {
                  setPhones([...phones, { countryCode: c.countryCode, phone: "" }]);
                  setStep(1);
                }}
                className="inline-flex h-10 w-full items-center justify-center gap-1 rounded-xl border border-dashed text-sm font-semibold text-primary"
              >
                <Plus className="size-4" />
                Agregar teléfono ({phones.length}/3)
              </button>
            )}
          </>
        )}
        {step === 1 && (
          <>
            <div className="space-y-3">
              {phones.slice(1).map((row, index) => {
                const i = index + 1;
                return (
                  <PhoneRowEditor
                    key={i}
                    idx={i}
                    row={row}
                    all={all}
                    selfId={c.id}
                    waText={waText}
                    onChange={(r) => {
                      setPhones(phones.map((x, j) => (j === i ? r : x)));
                      setDirty(true);
                    }}
                    onRemove={() => {
                      setPhones(phones.filter((_, j) => j !== i));
                      setDirty(true);
                    }}
                  />
                );
              })}
            </div>
            <TextField
              id="f-note"
              label="Nota"
              value={note}
              onChange={(v) => {
                setNote(v);
                setDirty(true);
              }}
              multiline
            />
          </>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          disabled={step === 0}
          onClick={() => setStep(0)}
          className="inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-sm font-semibold disabled:opacity-40"
        >
          <ChevronLeft className="size-4" />
          Anterior
        </button>
        <span className="text-xs font-semibold text-muted-foreground">{step + 1} de 2</span>
        <button
          type="button"
          disabled={step === 1}
          onClick={() => setStep(1)}
          className="inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-sm font-semibold disabled:opacity-40"
        >
          Siguiente
          <ChevronRight className="size-4" />
        </button>
      </div>
      <button
        type="button"
        disabled={!dirty}
        onClick={save}
        className="mt-4 inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-xl bg-primary font-bold text-primary-foreground disabled:opacity-40"
      >
        <Check className="size-4" />
        {dirty ? "Guardar cambios" : "Guardado"}
      </button>
    </Block>
  );
}

function PropertiesSection({ c }: { c: Contact }) {
  const props = contactProperties(c);
  const [editing, setEditing] = useState<OwnedProperty | null>(null);
  const saveProp = (p: OwnedProperty) => {
    const exists = props.some((x) => x.id === p.id);
    const next = exists ? props.map((x) => (x.id === p.id ? p : x)) : [...props, p];
    if (actions.updateContact(c.id, { properties: next, property: undefined })) {
      toast.success("Inmueble guardado");
      setEditing(null);
    }
  };
  const removeProp = (id: string) => {
    if (!window.confirm("¿Quitar este inmueble?")) return;
    if (
      actions.updateContact(c.id, {
        properties: props.filter((x) => x.id !== id),
        property: undefined,
      })
    )
      setEditing(null);
  };
  return (
    <Block title={`Inmuebles asociados (${props.length})`}>
      <div className="space-y-2">
        {props.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setEditing(p)}
            className="w-full rounded-xl border p-3 text-left"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-bold text-warning-ink">
                {OPERATION_LABELS[p.operation]}
              </span>
              <Pencil className="size-4 text-muted-foreground" />
            </div>
            <p className="mt-1 font-semibold">
              {p.neighborhood || "Sin barrio"}
              {p.address ? ` · ${p.address}` : ""}
            </p>
            <p className="text-xs text-muted-foreground">
              {[
                p.area && `${p.area} m²`,
                p.rooms && `${p.rooms} hab`,
                p.baths && `${p.baths} baños`,
                p.parking && `${p.parking} parq`,
              ]
                .filter(Boolean)
                .join(" · ") || "Datos por completar"}
            </p>
            <p className="text-sm font-semibold text-primary">
              {p.saleValue !== undefined && formatCOP(p.saleValue)}
              {p.saleValue !== undefined && p.rentValue !== undefined && " · "}
              {p.rentValue !== undefined && `${formatCOP(p.rentValue)}/mes`}
            </p>
          </button>
        ))}
        {props.length === 0 && (
          <p className="text-sm text-muted-foreground">Aún no hay inmuebles.</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => setEditing({ id: uid(), operation: "venta" })}
        className="mt-3 inline-flex h-11 w-full items-center justify-center gap-1 rounded-xl border border-dashed border-warning text-sm font-semibold text-primary"
      >
        <Plus className="size-4" />
        Agregar inmueble
      </button>
      <Drawer open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DrawerContent>
          {editing && (
            <PropertyForm
              key={editing.id}
              owner={c}
              initial={editing}
              clientType={c.clientType as 1 | 2 | 3}
              isNew={!props.some((x) => x.id === editing.id)}
              onSave={saveProp}
              onRemove={() => removeProp(editing.id)}
            />
          )}
        </DrawerContent>
      </Drawer>
    </Block>
  );
}

function PropertyForm({
  owner,
  initial,
  clientType,
  isNew,
  onSave,
  onRemove,
}: {
  owner: Contact;
  initial: OwnedProperty;
  clientType: 1 | 2 | 3;
  isNew: boolean;
  onSave: (p: OwnedProperty) => void;
  onRemove: () => void;
}) {
  const [p, setP] = useState<OwnedProperty>({
    ...initial,
    operation: clientType === 1 ? "venta" : clientType === 2 ? "arriendo" : "ambos",
  });
  const [step, setStep] = useState(0);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const setSwipeStep = (next: number) => setStep(Math.max(0, Math.min(5, next)));
  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.25)
      setSwipeStep(step + (dx < 0 ? 1 : -1));
  };
  const up = (patch: Partial<OwnedProperty>) => setP((x) => ({ ...x, ...patch }));
  const mapsQ = encodeURIComponent(
    `${p.address ?? ""} ${p.neighborhood ?? ""} ${p.city ?? ""}`.trim(),
  );
  const selectedMunicipality = municipalities.find(
    (x) => x.cod_mpio === p.cityCode || `${x.nom_mpio}, ${x.dpto}` === p.city,
  );
  const cityCode = p.cityCode ?? selectedMunicipality?.cod_mpio;
  const neighborhoodOptions =
    cityCode === "11001"
      ? bogotaNeighborhoods
      : cityCode
        ? (colombiaNeighborhoodCatalog[cityCode] ?? [])
        : [];
  const choose = (key: keyof OwnedProperty, label: string, value: boolean | undefined) => (
    <label
      key={String(key)}
      className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm"
    >
      <input
        aria-label={label}
        type="checkbox"
        checked={value ?? false}
        onChange={(e) => up({ [key]: e.target.checked } as Partial<OwnedProperty>)}
        className="size-5 shrink-0 accent-primary"
      />
      <span>{label}</span>
    </label>
  );
  const quantity = (key: "rooms" | "closets" | "baths" | "parking", label: string) => (
    <label key={key} className="block text-sm font-semibold">
      {label}
      <select
        value={p[key] ?? ""}
        onChange={(e) => up({ [key]: e.target.value ? Number(e.target.value) : undefined })}
        className={`${inputCls} mt-1`}
      >
        <option value="">Seleccionar</option>
        {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="mx-auto max-h-[85vh] w-full max-w-md overflow-y-auto px-5 pb-8">
      <DrawerHeader className="px-0 text-left">
        <DrawerTitle className="font-display text-xl">
          {isNew ? "Nuevo inmueble" : "Editar inmueble"}
        </DrawerTitle>
      </DrawerHeader>
      <div
        className="min-h-[25rem] space-y-3"
        onTouchStart={(event) => {
          const touch = event.touches[0];
          if (touch) swipeStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={handleTouchEnd}
      >
        {step <= 1 && (
          <h3 className="section-heading font-display font-bold">
            Información general del inmueble
          </h3>
        )}
        {step === 0 && (
          <>
            <CatalogPicker
              label="Ciudad o municipio"
              value={p.city ?? ""}
              options={municipalityOptions}
              onSelect={(value) => {
                const found = municipalities.find((x) => `${x.nom_mpio}, ${x.dpto}` === value);
                up(
                  found
                    ? {
                        city: value,
                        cityCode: found.cod_mpio,
                        department: found.dpto,
                        ...(value !== p.city ? { neighborhood: undefined } : {}),
                      }
                    : { city: undefined, cityCode: undefined, department: undefined },
                );
              }}
            />
            {cityCode && neighborhoodOptions.length > 0 ? (
              <CatalogPicker
                label="Barrio"
                value={p.neighborhood ?? ""}
                options={neighborhoodOptions}
                onSelect={(value) => up({ neighborhood: value })}
              />
            ) : (
              <div>
                <TextField
                  id="f-barrio"
                  label="Barrio"
                  value={p.neighborhood ?? ""}
                  onChange={(v) => up({ neighborhood: v || undefined })}
                />
                {cityCode && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    No hay barrios en el catálogo para este municipio; puedes escribirlo libremente.
                  </p>
                )}
              </div>
            )}
            <TextField
              id="f-complex"
              label="Nombre del conjunto"
              value={p.complexName ?? ""}
              onChange={(v) => up({ complexName: v || undefined })}
            />
            <TextField
              id="f-dir"
              label="Dirección"
              value={p.address ?? ""}
              onChange={(v) => up({ address: v || undefined })}
            />
            {mapsQ && (
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${mapsQ}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-[#4285F4] bg-[#4285F4] text-sm font-semibold text-white"
                >
                  <img src="/google-maps.svg" alt="" className="size-6" />
                  Google Maps
                </a>
                <a
                  href={`https://waze.com/ul?q=${mapsQ}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-[#33CCFF] bg-[#33CCFF] text-sm font-semibold text-[#263238]"
                >
                  <img src="/waze.svg" alt="" className="size-6" />
                  Waze
                </a>
              </div>
            )}
          </>
        )}
        {step === 1 && (
          <>
            {clientType !== 2 && (
              <NumberField
                id="f-sale"
                label="Precio de venta"
                money
                value={p.saleValue}
                onChange={(v) => up({ saleValue: v })}
              />
            )}
            {clientType !== 1 && (
              <NumberField
                id="f-rent"
                label="Valor del arriendo"
                money
                value={p.rentValue}
                onChange={(v) => up({ rentValue: v })}
              />
            )}
            <NumberField
              id="f-admin"
              label="Valor administración"
              money
              value={p.adminFee}
              onChange={(v) => up({ adminFee: v })}
            />
            <NumberField
              id="f-area"
              label="Área"
              suffix="m²"
              value={p.area}
              onChange={(v) => up({ area: v })}
            />
          </>
        )}
        {(step === 2 || step === 3 || step === 4) && (
          <h3 className="section-heading mt-2 font-display font-bold">Distribución del inmueble</h3>
        )}
        {step === 2 && (
          <>
            {quantity("rooms", "Habitaciones")}
            {quantity("baths", "Baños")}
            {quantity("parking", "Parqueaderos")}
            {quantity("closets", "Closets")}
          </>
        )}
        {step === 3 && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {choose("duplex", "Dúplex", p.duplex)}
              {choose("serviceRoom", "Cuarto de servicio", p.serviceRoom)}
              {choose("study", "Estudio", p.study)}
              {choose("jacuzzi", "Jacuzzi", p.jacuzzi)}
              {choose("sauna", "Sauna", p.sauna)}
              {choose("livingDining", "Sala-comedor", p.livingDining)}
              {choose("auxiliaryDining", "Comedor auxiliar", p.auxiliaryDining)}
              {choose("americanKitchen", "Cocina americana", p.americanKitchen)}
              {choose("laundryArea", "Zona de lavandería", p.laundryArea)}
            </div>
          </>
        )}
        {step === 4 && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {choose("fireplace", "Chimenea", p.fireplace)}
              {choose("bar", "Bar", p.bar)}
              {choose("balcony", "Balcón", p.balcony)}
              {choose("terrace", "Terraza", p.terrace)}
              {choose("gasStove", "Estufa a gas", p.gasStove)}
              {choose("gasHeater", "Calentador a gas", p.gasHeater)}
              {choose("garden", "Jardín", p.garden)}
              {choose("entranceHall", "Hall de entrada", p.entranceHall)}
              {choose("bedroomHall", "Hall de habitaciones", p.bedroomHall)}
              {choose("intercom", "Citófono", p.intercom)}
              {choose("lighting", "Iluminación", p.lighting)}
              {choose("parkingServitude", "Parqueadero con servidumbre", p.parkingServitude)}
              {choose("storage", "Bodega / depósito", p.storage)}
              {clientType !== 1 && (
                <>
                  {choose("adminIncluded", "El arriendo incluye administración", p.adminIncluded)}
                </>
              )}
            </div>
            <TextField
              id="f-notes"
              label="Notas adicionales"
              multiline
              value={p.notes ?? ""}
              onChange={(v) => up({ notes: v || undefined })}
            />
          </>
        )}
        {step === 5 && (
          <h3 className="section-heading mt-2 font-display font-bold">
            Características del sector
          </h3>
        )}
        {step === 5 && (
          <div className="grid grid-cols-2 gap-2">
            {choose("sectorAccessRoads", "Vías de acceso", p.sectorAccessRoads)}
            {choose("sectorShoppingCenters", "Centros comerciales", p.sectorShoppingCenters)}
            {choose("sectorSupermarkets", "Supermercados", p.sectorSupermarkets)}
            {choose("sectorPublicTransport", "Transporte público", p.sectorPublicTransport)}
            {choose("sectorParks", "Parques", p.sectorParks)}
            {choose("sectorSchools", "Colegios", p.sectorSchools)}
            {choose("sectorHospitals", "Hospitales", p.sectorHospitals)}
          </div>
        )}
      </div>
      {step === 5 && <PropertyFormatTools contact={owner} property={p} />}
      <div className="mt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setSwipeStep(step - 1)}
          disabled={step === 0}
          className="inline-flex h-10 items-center gap-1 rounded-lg border px-3 text-sm font-semibold disabled:opacity-40"
        >
          <ChevronLeft className="size-4" />
          Anterior
        </button>
        <span className="text-xs font-semibold text-muted-foreground">{step + 1} de 6</span>
        {step < 5 ? (
          <button
            type="button"
            onClick={() => setSwipeStep(step + 1)}
            className="inline-flex h-10 items-center gap-1 rounded-lg border px-3 text-sm font-semibold"
          >
            Siguiente
            <ChevronRight className="size-4" />
          </button>
        ) : (
          <span />
        )}
      </div>
      <button
        type="button"
        hidden={step !== 5}
        onClick={() => onSave({ ...normalizeProperty(p), id: p.id })}
        className="mt-4 h-12 w-full rounded-xl bg-primary font-bold text-primary-foreground"
      >
        Guardar inmueble
      </button>
      {!isNew && step === 5 && (
        <button
          type="button"
          onClick={onRemove}
          className="mt-2 h-10 w-full text-sm font-semibold text-destructive"
        >
          Quitar inmueble
        </button>
      )}
    </div>
  );
}

function PropertyPicker({
  c,
  owners,
  triggerLabel = "Vincular / desvincular inmuebles",
  heading = false,
}: {
  c: Contact;
  owners: Contact[];
  triggerLabel?: string;
  heading?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const pids = c.linkedPropertyIds ?? [];
  const toggleProp = (owner: Contact, pid: string) => {
    const set = new Set(pids);
    if (set.has(pid)) set.delete(pid);
    else set.add(pid);
    const ownerSet = new Set(c.linkedOwnerIds);
    const ownerHasAny = contactProperties(owner).some((p) => set.has(p.id));
    if (ownerHasAny) ownerSet.add(owner.id);
    else ownerSet.delete(owner.id);
    actions.updateContact(c.id, { linkedPropertyIds: [...set], linkedOwnerIds: [...ownerSet] });
  };
  const toggleOwner = (owner: Contact) => {
    const ownerSet = new Set(c.linkedOwnerIds);
    if (ownerSet.has(owner.id)) ownerSet.delete(owner.id);
    else ownerSet.add(owner.id);
    const ownerPids = new Set(contactProperties(owner).map((p) => p.id));
    actions.updateContact(c.id, {
      linkedOwnerIds: [...ownerSet],
      linkedPropertyIds: pids.filter((x) => !ownerPids.has(x) || ownerSet.has(owner.id)),
    });
  };
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          heading
            ? "section-heading mb-3 w-full text-left"
            : "mt-3 h-11 w-full rounded-xl border border-dashed text-sm font-semibold text-primary"
        }
      >
        {triggerLabel}
      </button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <div className="mx-auto max-h-[75vh] w-full max-w-md overflow-y-auto px-5 pb-8">
            <DrawerHeader className="px-0 text-left">
              <DrawerTitle className="font-display text-xl">Directorio de inmuebles</DrawerTitle>
            </DrawerHeader>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre, barrio o dirección"
              className="mb-3 h-11 w-full rounded-xl border bg-card px-3"
            />
            {owners.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Aún no hay clientes tipo 1, 2 o 3 activos.
              </p>
            )}
            <div className="space-y-3">
              {owners.map((o) => {
                const ownerMatches = `${o.name ?? ""} ${o.phone}`
                  .toLocaleLowerCase()
                  .includes(query.trim().toLocaleLowerCase());
                const props = contactProperties(o).filter(
                  (p) =>
                    !query.trim() ||
                    ownerMatches ||
                    `${p.neighborhood ?? ""} ${p.address ?? ""} ${p.complexName ?? ""}`
                      .toLocaleLowerCase()
                      .includes(query.trim().toLocaleLowerCase()),
                );
                if (query.trim() && !ownerMatches && props.length === 0) return null;
                const ownerOn = c.linkedOwnerIds.includes(o.id);
                return (
                  <div key={o.id} className="rounded-xl border p-3">
                    <p className="text-sm font-bold">
                      {o.name || displayPhone(o.countryCode, o.phone)}
                    </p>
                    {props.length === 0 && (
                      <button
                        type="button"
                        onClick={() => toggleOwner(o)}
                        aria-pressed={ownerOn}
                        className={`mt-2 flex w-full items-center gap-2 rounded-lg border p-2 text-left text-sm ${ownerOn ? "border-warning bg-warning/10" : ""}`}
                      >
                        <Check className={`size-4 ${ownerOn ? "" : "opacity-0"}`} />
                        Vincular propietario (sin inmuebles)
                      </button>
                    )}
                    {props.map((p) => {
                      const on = pids.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleProp(o, p.id)}
                          aria-pressed={on}
                          className={`mt-2 flex w-full items-center gap-2 rounded-lg border p-2 text-left ${on ? "border-warning bg-warning/10" : ""}`}
                        >
                          <span
                            className={`grid size-5 shrink-0 place-items-center rounded border ${on ? "border-primary bg-primary text-primary-foreground" : ""}`}
                          >
                            {on && <Check className="size-3" />}
                          </span>
                          <span className="min-w-0 text-sm">
                            <b>{OPERATION_LABELS[p.operation]}</b> ·{" "}
                            {p.neighborhood || "Sin barrio"}
                            {p.saleValue !== undefined && ` · ${formatCOP(p.saleValue)}`}
                            {p.rentValue !== undefined && ` · ${formatCOP(p.rentValue)}/mes`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
            {query.trim() &&
              !owners.some((o) =>
                `${o.name ?? ""} ${o.phone} ${contactProperties(o)
                  .map((p) => `${p.neighborhood ?? ""} ${p.address ?? ""} ${p.complexName ?? ""}`)
                  .join(" ")}`
                  .toLocaleLowerCase()
                  .includes(query.trim().toLocaleLowerCase()),
              ) && (
                <p className="mt-3 text-sm text-muted-foreground">
                  No hay inmuebles con ese criterio.
                </p>
              )}
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

function LogModule({ c }: { c: Contact }) {
  const [formMode, setFormMode] = useState<"schedule" | "result" | null>(null);
  const [resultLogId, setResultLogId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [scheduledAt, setScheduledAt] = useState(() =>
    toLocalDateTime(new Date(Date.now() + 60 * 60_000)),
  );
  const [nextDetail, setNextDetail] = useState("");
  const na = nextAction(c);
  const plannedLogs = c.logs.filter((log) => !!log.nextAt && !log.resultText?.trim());

  const saveSchedule = () => {
    const date = new Date(scheduledAt);
    if (!scheduledAt || Number.isNaN(date.getTime()) || date <= new Date()) {
      toast.error("La próxima gestión debe tener una fecha y hora futuras");
      return;
    }
    const ok = actions.addLog(c.id, {
      tags: [],
      text: "",
      nextAt: date.toISOString(),
      nextDetail: nextDetail.trim() || undefined,
    });
    if (!ok) return;
    setNextDetail("");
    setFormMode(null);
    toast.success("Próxima gestión programada");
  };

  const saveResult = () => {
    if (!text.trim()) {
      toast.error("Escribe el resultado de la gestión");
      return;
    }
    if (!resultLogId) return;
    const ok = actions.updateLog(c.id, resultLogId, {
      resultText: text.trim(),
      resultAt: new Date().toISOString(),
    });
    if (!ok) {
      toast.error("No se pudo guardar el resultado");
      return;
    }
    setText("");
    setResultLogId(null);
    setFormMode(null);
    toast.success("Resultado guardado en el historial");
  };

  return (
    <Block title="Historial de gestiones">
      {plannedLogs.map((log) => (
        <div key={log.id} className="mb-3 rounded-xl border-l-4 border-warning bg-warning/10 p-3">
          <span className="section-heading mb-2 block text-xs font-bold uppercase tracking-wide">
            Próxima gestión
          </span>
          <span className="block font-semibold capitalize">
            {new Date(log.nextAt!).toLocaleString("es-CO", {
              weekday: "long",
              day: "numeric",
              month: "short",
              hour: "numeric",
              minute: "2-digit",
            })}
          </span>
          {log.nextDetail && <span className="block text-sm">{log.nextDetail}</span>}
          <button
            type="button"
            onClick={() => {
              setResultLogId(log.id);
              setFormMode("result");
            }}
            className="mt-3 h-10 w-full rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground"
          >
            Registrar resultado
          </button>
        </div>
      ))}
      {formMode === "result" ? (
        <div className="space-y-3">
          <div>
            <div className="mb-1 flex min-h-9 items-center justify-between gap-2">
              <label htmlFor="log-text" className="text-sm font-semibold">
                Resultado de la gestión
              </label>
              <VoiceButton onText={(t) => setText((v) => appendText(v, t))} />
            </div>
            <textarea
              id="log-text"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full rounded-xl border bg-card p-3 text-base outline-hidden focus:ring-2 focus:ring-ring"
            />
          </div>
          <button
            type="button"
            onClick={saveResult}
            className="h-12 w-full rounded-xl bg-primary font-bold text-primary-foreground"
          >
            Guardar resultado
          </button>
          <button
            type="button"
            onClick={() => {
              setFormMode(null);
              setResultLogId(null);
              setText("");
            }}
            className="h-10 w-full text-sm font-semibold text-muted-foreground"
          >
            Cancelar
          </button>
        </div>
      ) : formMode === "schedule" ? (
        <div className="space-y-3">
          <Field label="Fecha y hora" htmlFor="log-next-at">
            <input
              id="log-next-at"
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className={inputCls}
            />
          </Field>
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="log-next-detail" className="text-sm font-semibold">
                ¿Qué se hará?
              </label>
              <VoiceButton onText={(t) => setNextDetail((v) => appendText(v, t))} />
            </div>
            <textarea
              id="log-next-detail"
              rows={2}
              value={nextDetail}
              onChange={(e) => setNextDetail(e.target.value)}
              className="w-full rounded-xl border bg-card p-3 text-base"
            />
          </div>
          <button
            type="button"
            onClick={saveSchedule}
            className="h-12 w-full rounded-xl bg-primary font-bold text-primary-foreground"
          >
            Guardar próxima gestión
          </button>
          <button
            type="button"
            onClick={() => setFormMode(null)}
            className="h-10 w-full text-sm font-semibold text-muted-foreground"
          >
            Cancelar
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={!!na}
          onClick={() => setFormMode("schedule")}
          className="h-11 w-full rounded-xl border border-dashed text-sm font-semibold text-primary"
        >
          Registrar próxima gestión
        </button>
      )}

      {c.logs.length > 0 && (
        <ol className="mt-6 space-y-4 border-l-2 pl-4">
          {c.logs.map((l) => (
            <li key={l.id} className="relative">
              <span className="absolute -left-[23px] top-1 size-3 rounded-full border-2 border-card bg-warning" />
              <p className="text-xs font-semibold text-muted-foreground">
                {new Date(l.performedAt ?? l.createdAt).toLocaleString("es-CO", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </p>
              {l.tags.length > 0 && (
                <p className="mt-0.5 text-xs font-semibold text-primary">{l.tags.join(" · ")}</p>
              )}
              {l.text && <p className="text-sm">{l.text}</p>}
              {l.nextAt && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Pactado para{" "}
                  {new Date(l.nextAt).toLocaleString("es-CO", {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                  {l.nextDetail ? `: ${l.nextDetail}` : ""}
                </p>
              )}
              {l.resultText && (
                <div className="mt-2 rounded-lg bg-secondary p-3">
                  <p className="text-xs font-bold">Resultado</p>
                  <p className="text-sm">{l.resultText}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(l.resultAt ?? l.createdAt).toLocaleString("es-CO", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </Block>
  );
}

function toLocalDateTime(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

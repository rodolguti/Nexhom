import { MessageCircle, Phone } from "lucide-react";
import type { Contact } from "@/lib/nexhom/types";
import { displayPhone, telLink, waLink } from "@/lib/nexhom/rules";
import { useAppState } from "@/lib/nexhom/store";

export function useWaText(c: Contact): string {
  const { settings } = useAppState();
  const t = c.status === "activo" ? settings.waTemplateActivo : settings.waTemplatePorContactar;
  return t.replace(/\{nombre\}/g, c.name ?? "").replace(/\s+,/g, ",");
}

export function PhoneActions({
  contact,
  compact = false,
}: {
  contact: Contact;
  compact?: boolean;
}) {
  const text = useWaText(contact);
  return (
    <div className="contact-actions flex shrink-0 items-center gap-2">
      <a
        href={telLink(contact.countryCode, contact.phone)}
        onClick={(e) => e.stopPropagation()}
        aria-label="Llamar"
        className="grid size-11 place-items-center rounded-full border bg-card text-foreground"
      >
        <Phone className="size-5" />
      </a>
      <a
        href={waLink(contact.countryCode, contact.phone, text)}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => e.stopPropagation()}
        aria-label="WhatsApp"
        className={`inline-flex h-11 items-center gap-1.5 rounded-full bg-success text-success-foreground ${compact ? "w-11 justify-center" : "px-4 text-base font-semibold"}`}
      >
        <MessageCircle className="size-5" />
        {!compact && "WhatsApp"}
      </a>
    </div>
  );
}

export function PhoneLink({ contact }: { contact: Contact }) {
  const text = useWaText(contact);
  return (
    <a
      href={waLink(contact.countryCode, contact.phone, text)}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="font-mono text-sm text-success underline-offset-2 hover:underline"
    >
      {displayPhone(contact.countryCode, contact.phone)}
    </a>
  );
}

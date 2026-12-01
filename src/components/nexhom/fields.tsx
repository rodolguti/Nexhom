import { Minus, Plus } from "lucide-react";
import { VoiceButton, appendText } from "./VoiceButton";

export const inputCls =
  "h-12 w-full rounded-xl border bg-card px-3 text-base outline-hidden focus:ring-2 focus:ring-ring";

export function Field({ label, htmlFor, required, children, voice }: {
  label: string; htmlFor: string; required?: boolean | undefined; children: React.ReactNode; voice?: (t: string) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex min-h-9 items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-semibold">
          {label} {required && <span className="text-warning-ink">*</span>}
        </label>
        {voice && <VoiceButton onText={voice} />}
      </div>
      {children}
    </div>
  );
}

export function TextField({ id, label, value, onChange, voice = true, multiline, required }: {
  id: string; label: string; value: string; onChange: (v: string) => void; voice?: boolean; multiline?: boolean; required?: boolean;
}) {
  return (
    <Field label={label} htmlFor={id} required={required} {...(voice ? { voice: (t: string) => onChange(appendText(value, t)) } : {})}>
      {multiline ? (
        <textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl border bg-card p-3 text-base outline-hidden focus:ring-2 focus:ring-ring" />
      ) : (
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} />
      )}
    </Field>
  );
}

export function NumberField({ id, label, value, onChange, money, required, suffix }: {
  id: string; label: string; value: number | undefined; onChange: (v: number | undefined) => void; money?: boolean; required?: boolean; suffix?: string;
}) {
  const shown = value === undefined ? "" : money ? new Intl.NumberFormat("es-CO").format(value) : String(value);
  return (
    <Field label={label} htmlFor={id} required={required}>
      <div className="relative">
        {money && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>}
        <input id={id} inputMode="numeric" value={shown}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, "");
            onChange(d ? Number(d) : undefined);
          }}
          className={`${inputCls} ${money ? "pl-7 pr-14" : ""}`} />
        {(money || suffix) && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">{money ? "COP" : suffix}</span>
        )}
      </div>
    </Field>
  );
}

export function Stepper({ label, value, onChange, step = 1 }: {
  label: string; value: number | undefined; onChange: (v: number | undefined) => void; step?: number;
}) {
  const v = value ?? 0;
  return (
    <div className="flex items-center justify-between rounded-xl border bg-card p-2 pl-3">
      <span className="text-sm font-semibold">{label}</span>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={`Menos ${label}`} onClick={() => onChange(Math.max(0, v - step) || undefined)}
          className="grid size-10 place-items-center rounded-lg bg-secondary"><Minus className="size-4" /></button>
        <span className="w-8 text-center font-display text-lg font-bold">{value ?? "–"}</span>
        <button type="button" aria-label={`Más ${label}`} onClick={() => onChange(v + step)}
          className="grid size-10 place-items-center rounded-lg bg-secondary"><Plus className="size-4" /></button>
      </div>
    </div>
  );
}

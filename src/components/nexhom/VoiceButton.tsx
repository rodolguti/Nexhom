import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { toast } from "sonner";

type SR = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function VoiceButton({ onText, label = "Dictar" }: { onText: (t: string) => void; label?: string }) {
  const [on, setOn] = useState(false);
  const ref = useRef<SR | null>(null);
  useEffect(() => () => ref.current?.stop(), []);

  const toggle = () => {
    if (on) {
      ref.current?.stop();
      return;
    }
    const w = window as unknown as Record<string, unknown>;
    const Ctor = (w["SpeechRecognition"] ?? w["webkitSpeechRecognition"]) as (new () => SR) | undefined;
    if (!Ctor) {
      toast.error("Tu navegador no permite dictado por voz. Prueba con Chrome.");
      return;
    }
    const r = new Ctor();
    r.lang = "es-CO";
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      const t = Array.from(e.results).map((x) => x[0]?.transcript ?? "").join(" ").trim();
      if (t) onText(t);
    };
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    ref.current = r;
    setOn(true);
    r.start();
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={on ? "Detener dictado" : label}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
        on ? "animate-pulse bg-warning text-warning-foreground" : "bg-secondary text-secondary-foreground"
      }`}
    >
      {on ? <MicOff className="size-4" /> : <Mic className="size-4" />}
      {on ? "Escuchando…" : label}
    </button>
  );
}

export function appendText(prev: string, t: string) {
  return prev ? `${prev.trimEnd()} ${t}` : t;
}

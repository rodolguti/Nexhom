import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { toast } from "sonner";

type SR = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
};

export function VoiceButton({
  onText,
  label = "Dictar",
}: {
  onText: (t: string) => void;
  label?: string;
}) {
  const [on, setOn] = useState(false);
  const ref = useRef<SR | null>(null);
  useEffect(() => () => ref.current?.stop(), []);

  const toggle = () => {
    if (on) {
      ref.current?.stop();
      return;
    }
    const w = window as unknown as Record<string, unknown>;
    const Ctor = (w["SpeechRecognition"] ?? w["webkitSpeechRecognition"]) as
      (new () => SR) | undefined;
    if (!Ctor) {
      toast.error(
        "El dictado por voz no está disponible en este navegador. Prueba desde Chrome o Edge.",
      );
      return;
    }
    if (!window.isSecureContext) {
      toast.error("El dictado necesita una conexión segura (HTTPS).");
      return;
    }
    const r = new Ctor();
    r.lang = "es-CO";
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      const t = Array.from(e.results)
        .map((x) => x[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (t) onText(t);
    };
    r.onend = () => {
      setOn(false);
      ref.current = null;
    };
    r.onerror = (event) => {
      setOn(false);
      ref.current = null;
      const messages: Record<string, string> = {
        "not-allowed":
          "Permite el acceso al micrófono en los permisos del navegador y vuelve a intentar.",
        "service-not-allowed": "El navegador bloqueó el servicio de dictado por voz.",
        "audio-capture": "No se encontró un micrófono disponible.",
        "no-speech": "No se detectó voz. Intenta hablar más cerca del micrófono.",
        network: "No se pudo conectar con el servicio de dictado. Revisa tu conexión.",
      };
      toast.error(
        messages[event.error ?? ""] ??
          "No se pudo iniciar el dictado. Revisa el permiso del micrófono e intenta otra vez.",
      );
    };
    ref.current = r;
    setOn(true);
    try {
      r.start();
    } catch {
      setOn(false);
      ref.current = null;
      toast.error("No se pudo iniciar el micrófono. Comprueba sus permisos e inténtalo de nuevo.");
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={on ? "Detener dictado" : label}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
        on
          ? "animate-pulse bg-warning text-warning-foreground"
          : "bg-secondary text-secondary-foreground"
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

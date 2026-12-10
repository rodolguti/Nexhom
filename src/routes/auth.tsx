import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/nexhom/supabase";
import logo from "@/assets/nexhom_logo.png.asset.json";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar · NEXHOM" },
      { name: "description", content: "Crea tu cuenta de NEXHOM o inicia sesión." },
      { property: "og:title", content: "Entrar · NEXHOM" },
      { property: "og:description", content: "Crea tu cuenta de NEXHOM o inicia sesión." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

const input = "h-12 w-full rounded-xl border bg-card px-3 text-base outline-hidden focus:ring-2 focus:ring-ring";

function AuthPage() {
  const [mode, setMode] = useState<"signup" | "signin" | "forgot" | "recovery">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [wa, setWa] = useState("");
  const [pw, setPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "recovery")
      setMode("recovery");

    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("recovery");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth?mode=recovery`,
      });
      setBusy(false);
      if (error) { toast.error("No pudimos enviar el correo de recuperación. Verifica el correo e inténtalo de nuevo."); return; }
      toast.success("Te enviamos un enlace para recuperar tu contraseña.");
      setMode("signin");
      return;
    }
    if (mode === "recovery") {
      if (pw.length < 6) { setBusy(false); toast.error("La contraseña debe tener mínimo 6 caracteres"); return; }
      if (pw !== confirmPw) { setBusy(false); toast.error("Las contraseñas no coinciden"); return; }
      const { error } = await supabase.auth.updateUser({ password: pw });
      setBusy(false);
      if (error) { toast.error("No pudimos actualizar la contraseña. Solicita un nuevo enlace e inténtalo otra vez."); return; }
      toast.success("Contraseña actualizada.");
      navigate({ to: "/hoy" });
      return;
    }
    if (pw.length < 6) { setBusy(false); toast.error("La contraseña debe tener mínimo 6 caracteres"); return; }
    if (mode === "signup") {
      if (!name.trim() || !wa.trim()) { toast.error("Completa nombre y WhatsApp"); setBusy(false); return; }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(), password: pw,
        options: { emailRedirectTo: window.location.origin, data: { full_name: name.trim(), whatsapp: wa.trim() } },
      });
      setBusy(false);
      if (error) { toast.error(error.message.includes("registered") ? "Ese correo ya tiene cuenta. Inicia sesión." : error.message); return; }
      if (data.session) { toast.success("¡Bienvenido! Tienes 7 días de prueba gratis."); navigate({ to: "/hoy" }); }
      else toast("Revisa tu correo para confirmar la cuenta.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
      setBusy(false);
      if (error) { toast.error("Correo o contraseña incorrectos"); return; }
      navigate({ to: "/hoy" });
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-background px-6 py-10">
      <img src={logo.url} alt="NEXHOM" className="mx-auto h-12 w-auto" />
      <p className="mt-3 text-center text-sm text-muted-foreground">Tu agenda comercial inmobiliaria</p>
      {(mode === "signup" || mode === "signin") && (
        <div className="mt-8 grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1" role="tablist">
          {(["signup", "signin"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={mode === t} onClick={() => setMode(t)}
              className={`h-10 rounded-lg text-sm font-semibold ${mode === t ? "bg-card text-primary shadow-card" : "text-muted-foreground"}`}>
              {t === "signup" ? "Crear mi cuenta" : "Iniciar sesión"}
            </button>
          ))}
        </div>
      )}
      <form onSubmit={submit} className="mt-6 space-y-3">
        {(mode === "signup" || mode === "signin") && <>
        {mode === "signup" && (
          <>
            <label className="block text-sm font-semibold">Nombre completo<input className={`${input} mt-1`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
          </>
        )}
        <label className="block text-sm font-semibold">Correo electrónico<input type="email" required className={`${input} mt-1`} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        {mode === "signup" && (
          <label className="block text-sm font-semibold">Número de WhatsApp<input inputMode="tel" className={`${input} mt-1`} value={wa} onChange={(e) => setWa(e.target.value)} placeholder="+57 300 123 4567" /></label>
        )}
        <label className="block text-sm font-semibold">Contraseña<input type="password" required minLength={6} className={`${input} mt-1`} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} /></label>
        {mode === "signin" && <button type="button" onClick={() => setMode("forgot")} className="cursor-pointer text-sm font-semibold text-primary">¿Olvidaste tu contraseña?</button>}
        </>}
        {mode === "forgot" && <>
          <p className="text-sm text-muted-foreground">Te enviaremos un enlace al correo registrado para crear una contraseña nueva.</p>
          <label className="block text-sm font-semibold">Correo electrónico<input type="email" required className={`${input} mt-1`} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        </>}
        {mode === "recovery" && <>
          <p className="text-sm text-muted-foreground">Crea una contraseña nueva para tu cuenta.</p>
          <label className="block text-sm font-semibold">Nueva contraseña<input type="password" required minLength={6} className={`${input} mt-1`} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></label>
          <label className="block text-sm font-semibold">Confirmar contraseña<input type="password" required minLength={6} className={`${input} mt-1`} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} autoComplete="new-password" /></label>
        </>}
        <button type="submit" disabled={busy} className="mt-2 h-12 w-full rounded-xl bg-primary font-bold text-primary-foreground disabled:opacity-50">
          {busy ? "Un momento…" : mode === "signup" ? "Crear cuenta y empezar prueba" : mode === "signin" ? "Entrar" : mode === "forgot" ? "Enviar enlace de recuperación" : "Guardar contraseña nueva"}
        </button>
        {mode === "signup" && <p className="text-center text-xs text-muted-foreground">7 días gratis. Sin tarjeta.</p>}
        {(mode === "forgot" || mode === "recovery") && <button type="button" onClick={() => setMode("signin")} className="w-full cursor-pointer text-sm font-semibold text-primary">Volver a iniciar sesión</button>}
      </form>
    </div>
  );
}

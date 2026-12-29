import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/nexhom/supabase";
import { Eye, EyeOff } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar · NEXHAB" },
      { name: "description", content: "Crea tu cuenta de NEXHAB o inicia sesión." },
      { property: "og:title", content: "Entrar · NEXHAB" },
      { property: "og:description", content: "Crea tu cuenta de NEXHAB o inicia sesión." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

const input =
  "h-12 w-full rounded-xl border bg-card px-3 text-base outline-hidden focus:ring-2 focus:ring-ring";

function AuthPage() {
  const [mode, setMode] = useState<"signup" | "signin" | "forgot" | "recovery">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [wa, setWa] = useState("");
  const [pw, setPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const validNewPassword = (value: string) =>
    value.length >= 8 &&
    /[a-z]/.test(value) &&
    /[A-Z]/.test(value) &&
    /\d/.test(value) &&
    /[^A-Za-z0-9]/.test(value);
  const passwordHelp =
    "Usa mínimo 8 caracteres, una mayúscula, una minúscula, un número y un símbolo.";

  useEffect(() => {
    let disposed = false;
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const oauthCode = params.get("code");
    const tokenHash = params.get("token_hash") ?? hashParams.get("token_hash");
    const authError = params.get("error_description") ?? hashParams.get("error_description");

    if (oauthCode) {
      // Finish the PKCE callback before route guards or UI navigation check the session.
      void supabase.auth.exchangeCodeForSession(oauthCode).then(({ data, error }) => {
        if (disposed) return;
        if (error || !data.session) {
          toast.error("No pudimos completar el acceso con Google. Vuelve a intentarlo.");
          window.history.replaceState({}, document.title, "/auth");
          return;
        }
        const isRecovery = params.get("mode") === "recovery";
        window.history.replaceState({}, document.title, isRecovery ? "/auth?mode=recovery" : "/auth");
        if (isRecovery) setMode("recovery");
        else navigate({ to: "/hoy" });
      });
    } else if (authError) {
      toast.error("El enlace de recuperación venció o ya fue usado. Solicita uno nuevo.");
      setMode("forgot");
    } else if (tokenHash && (params.get("type") ?? hashParams.get("type")) === "recovery") {
      void supabase.auth
        .verifyOtp({ token_hash: tokenHash, type: "recovery" })
        .then(({ error }) => {
          if (disposed) return;
          if (error) {
            setMode("forgot");
            toast.error("El enlace de recuperación venció o ya fue usado. Solicita uno nuevo.");
          } else {
            setMode("recovery");
            window.history.replaceState({}, document.title, "/auth?mode=recovery");
          }
        });
    } else if (params.get("mode") === "recovery") {
      // The PKCE callback is usually exchanged automatically by the Supabase client.
      void supabase.auth.getSession().then(({ data }) => {
        if (disposed) return;
        if (data.session) setMode("recovery");
        else {
          setMode("forgot");
          toast.error("No pudimos validar el enlace. Solicita uno nuevo e inténtalo otra vez.");
        }
      });
    }

    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("recovery");
      if (event === "SIGNED_IN") {
        const oauthPhone = sessionStorage.getItem("nexhab_oauth_phone");
        if (oauthPhone) {
          sessionStorage.removeItem("nexhab_oauth_phone");
          queueMicrotask(async () => {
            const { data: current } = await supabase.auth.getUser();
            if (!current.user) return;
            await supabase.auth.updateUser({ data: { whatsapp: oauthPhone } });
            await supabase
              .from("profiles")
              .update({ whatsapp: oauthPhone })
              .eq("id", current.user.id);
          });
        }
      }
    });
    return () => {
      disposed = true;
      data.subscription.unsubscribe();
    };
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth?mode=recovery`,
      });
      setBusy(false);
      if (error) {
        toast.error(
          "No pudimos enviar el correo de recuperación. Verifica el correo e inténtalo de nuevo.",
        );
        return;
      }
      toast.success("Te enviamos un enlace para recuperar tu contraseña.");
      setMode("signin");
      return;
    }
    if (mode === "recovery") {
      if (!validNewPassword(pw)) {
        setBusy(false);
        toast.error(passwordHelp);
        return;
      }
      if (pw !== confirmPw) {
        setBusy(false);
        toast.error("Las contraseñas no coinciden");
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: pw });
      setBusy(false);
      if (error) {
        toast.error(
          "No pudimos actualizar la contraseña. Solicita un nuevo enlace e inténtalo otra vez.",
        );
        return;
      }
      toast.success("Contraseña actualizada.");
      navigate({ to: "/hoy" });
      return;
    }
    if (mode === "signup" && !validNewPassword(pw)) {
      setBusy(false);
      toast.error(passwordHelp);
      return;
    }
    if (mode === "signup") {
      const waDigits = wa.replace(/\D/g, "");
      if (!name.trim() || waDigits.length < 8 || waDigits.length > 15) {
        toast.error("Completa el nombre y un WhatsApp válido (8 a 15 dígitos).");
        setBusy(false);
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: pw,
        options: {
          emailRedirectTo: window.location.origin,
          data: { full_name: name.trim(), whatsapp: wa.trim() },
        },
      });
      setBusy(false);
      if (error) {
        toast.error(
          error.message.includes("registered")
            ? "Este correo ya está asociado a una cuenta. Ingresa con ese correo y tu clave."
            : error.message,
        );
        return;
      }
      if (!data.session && data.user && data.user.identities?.length === 0) {
        toast.error(
          "Este correo ya está asociado a una cuenta. Ingresa con ese correo y tu clave.",
        );
        setMode("signin");
        return;
      }
      if (data.session) {
        toast.success("¡Bienvenido! Tienes 30 días de prueba gratis.");
        navigate({ to: "/hoy" });
      } else toast("Revisa tu correo para confirmar la cuenta.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: pw,
      });
      setBusy(false);
      if (error) {
        toast.error("Correo o contraseña incorrectos");
        return;
      }
      navigate({ to: "/hoy" });
    }
  };

  const oauth = async (provider: "google") => {
    if (mode === "signup") {
      const digits = wa.replace(/\D/g, "");
      if (digits.length < 8 || digits.length > 15) {
        toast.error("Ingresa un WhatsApp válido para crear la cuenta.");
        return;
      }
      sessionStorage.setItem("nexhab_oauth_phone", wa.trim());
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (error) toast.error("No se pudo iniciar con este proveedor. Revisa su configuración.");
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-background px-6 py-10">
      <img
        src="/nexhom-logo-light.jpeg"
        alt="NEXHAB · Agenda comercial inmobiliaria"
        className="brand-logo-light mx-auto h-16 w-64 object-cover"
      />
      <img
        src="/nexhom-logo-dark.jpeg"
        alt="NEXHAB · Agenda comercial inmobiliaria"
        className="brand-logo-dark mx-auto h-16 w-64 object-cover"
      />
      <p className="mt-3 text-center text-sm text-muted-foreground">
        Tu agenda comercial inmobiliaria
      </p>
      {(mode === "signup" || mode === "signin") && (
        <div className="mt-8 grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1" role="tablist">
          {(["signup", "signin"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={mode === t}
              onClick={() => setMode(t)}
              className={`h-10 rounded-lg text-sm font-semibold ${mode === t ? "bg-card text-primary shadow-card" : "text-muted-foreground"}`}
            >
              {t === "signup" ? "Crear mi cuenta" : "Iniciar sesión"}
            </button>
          ))}
        </div>
      )}
      <form onSubmit={submit} className="mt-6 space-y-3">
        {(mode === "signup" || mode === "signin") && (
          <>
            {mode === "signup" && (
              <>
                <label className="block text-sm font-semibold">
                  Nombre completo
                  <input
                    className={`${input} mt-1`}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </label>
              </>
            )}
            <label className="block text-sm font-semibold">
              Correo electrónico
              <input
                type="email"
                required
                className={`${input} mt-1`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </label>
            {mode === "signup" && (
              <label className="block text-sm font-semibold">
                Número de WhatsApp
                <input
                  inputMode="tel"
                  type="tel"
                  required
                  className={`${input} mt-1`}
                  value={wa}
                  onChange={(e) => setWa(e.target.value.replace(/[^0-9+\s()-]/g, "").slice(0, 20))}
                  placeholder="+57 300 123 4567"
                />
                <span className="mt-1 block text-sm font-normal text-muted-foreground">
                  Obligatorio para configurar recordatorios.
                </span>
              </label>
            )}
            <label className="block text-sm font-semibold">
              Contraseña
              <div className="mt-1 flex gap-2">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  minLength={mode === "signup" ? 8 : 1}
                  className={input}
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="shrink-0 rounded-xl border px-3 text-xs font-semibold"
                >
                  {showPw ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </div>
              {mode === "signup" && (
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  {passwordHelp}
                </span>
              )}
            </label>
            {mode === "signin" && (
              <button
                type="button"
                onClick={() => setMode("forgot")}
                className="cursor-pointer text-sm font-semibold text-primary"
              >
                ¿Olvidaste tu contraseña?
              </button>
            )}
          </>
        )}
        {mode === "forgot" && (
          <>
            <p className="text-sm text-muted-foreground">
              Te enviaremos un enlace al correo registrado para crear una contraseña nueva.
            </p>
            <label className="block text-sm font-semibold">
              Correo electrónico
              <input
                type="email"
                required
                className={`${input} mt-1`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </label>
          </>
        )}
        {mode === "recovery" && (
          <>
            <p className="text-sm text-muted-foreground">
              Crea una contraseña nueva para tu cuenta.
            </p>
            <label className="block text-sm font-semibold">
              Nueva contraseña
              <div className="mt-1 flex gap-2">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  minLength={8}
                  className={input}
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="shrink-0 rounded-xl border px-3 text-xs font-semibold"
                >
                  {showPw ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </div>
              <span className="mt-1 block text-xs font-normal text-muted-foreground">
                {passwordHelp}
              </span>
            </label>
            <label className="block text-sm font-semibold">
              Confirmar contraseña
              <div className="mt-1 flex gap-2">
                <input
                  type={showConfirmPw ? "text" : "password"}
                  required
                  minLength={8}
                  className={input}
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw(!showConfirmPw)}
                  className="shrink-0 rounded-xl border px-3 text-xs font-semibold"
                >
                  {showConfirmPw ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </div>
            </label>
          </>
        )}
        <button
          type="submit"
          disabled={busy}
          className="mt-2 h-12 w-full rounded-xl bg-primary font-bold text-primary-foreground disabled:opacity-50"
        >
          {busy
            ? "Un momento…"
            : mode === "signup"
              ? "Crear cuenta y empezar prueba"
              : mode === "signin"
                ? "Entrar"
                : mode === "forgot"
                  ? "Enviar enlace de recuperación"
                  : "Guardar contraseña nueva"}
        </button>
        {mode === "signup" && (
          <p className="text-center text-xs text-muted-foreground">30 días gratis. Sin tarjeta.</p>
        )}
        {(mode === "forgot" || mode === "recovery") && (
          <button
            type="button"
            onClick={() => setMode("signin")}
            className="w-full cursor-pointer text-sm font-semibold text-primary"
          >
            Volver a iniciar sesión
          </button>
        )}
      </form>
      {(mode === "signup" || mode === "signin") && (
        <div className="mt-4 space-y-2">
          <p className="text-center text-sm text-muted-foreground">o continúa con</p>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => void oauth("google")}
              className="flex h-12 items-center justify-center gap-3 rounded-xl border border-neutral-300 bg-white px-4 font-semibold text-neutral-800 shadow-sm transition-colors hover:bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-white"
            >
              <svg aria-hidden="true" className="h-5 w-5 shrink-0" viewBox="0 0 48 48">
                <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15Z" />
                <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
                <path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z" />
                <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z" />
              </svg>
              <span>Continuar con Google</span>
            </button>
          </div>
        </div>
      )}
      {(mode === "signup" || mode === "signin") && (
        <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm font-semibold">
          <a href="/terminos" className="text-primary underline">
            Términos
          </a>
          <a href="/privacidad" className="text-primary underline">
            Política de privacidad
          </a>
          <a href="/eliminacion-de-datos" className="text-primary underline">
            Eliminación de datos
          </a>
        </div>
      )}
    </div>
  );
}
